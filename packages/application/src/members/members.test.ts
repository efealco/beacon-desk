import { describe, expect, it } from 'vitest'
import { asOrganizationId } from '@beacon/domain'
import { createTestContext, seedMember } from '../testing'

const newPerson = {
  name: 'Jonas Weber',
  email: 'jonas@lumen.example',
  initialPassword: 'start-here-2026',
}

async function setup() {
  const ctx = createTestContext()
  const owner = await seedMember(ctx, 'owner', { email: 'owner@lumen.example' })
  return { ctx, owner }
}

describe('members: listing', () => {
  it('lists members with role and join date, owners first then by name', async () => {
    const { ctx, owner } = await setup()
    const agent = await seedMember(ctx, 'agent', { email: 'sam@lumen.example' })
    await seedMember(ctx, 'requester', { email: 'riley@lumen.example' })

    const members = await ctx.app.members.list.execute(agent.actor)

    expect(members.map((m) => m.role)).toEqual(['owner', 'agent', 'requester'])
    expect(members[0]).toMatchObject({ user: { id: owner.actor.userId }, role: 'owner' })
    expect(members[0]?.joinedAt).toEqual(expect.any(Date))
  })

  it('forbids requesters from listing members', async () => {
    const { ctx } = await setup()
    const requester = await seedMember(ctx, 'requester')

    await expect(ctx.app.members.list.execute(requester.actor)).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'permission.member:read',
    })
  })

  it('does not show members of another organization', async () => {
    const { ctx, owner } = await setup()
    await seedMember(ctx, 'owner', { organizationId: 'org-other', email: 'other@example.test' })

    const members = await ctx.app.members.list.execute(owner.actor)

    expect(members.map((m) => m.user.email)).toEqual(['owner@lumen.example'])
  })
})

describe('members: adding', () => {
  it('creates a new user and a membership, and publishes member.added', async () => {
    const { ctx, owner } = await setup()

    const added = await ctx.app.members.add.execute(owner.actor, {
      ...newPerson,
      role: 'admin',
    })

    expect(added).toMatchObject({ role: 'admin', user: { email: newPerson.email } })
    const signIn = await ctx.app.identity.signIn.execute({
      email: newPerson.email,
      password: newPerson.initialPassword,
    })
    expect(signIn.actor).toMatchObject({
      role: 'admin',
      organizationId: owner.actor.organizationId,
    })
    expect(ctx.deps.events.events).toContainEqual(
      expect.objectContaining({ type: 'member.added', userId: added.user.id, role: 'admin' }),
    )
  })

  it('adds an existing user from another workspace without changing their password', async () => {
    const { ctx, owner } = await setup()
    const elsewhere = await seedMember(ctx, 'agent', {
      organizationId: 'org-other',
      email: 'nomad@example.test',
    })

    const added = await ctx.app.members.add.execute(owner.actor, {
      name: 'Someone Else',
      email: elsewhere.email,
      role: 'agent',
      initialPassword: 'ignored-password',
    })

    expect(added.user.id).toBe(elsewhere.actor.userId)
    await expect(
      ctx.app.identity.signIn.execute({ email: elsewhere.email, password: elsewhere.password }),
    ).resolves.toBeDefined()
  })

  it('rejects an existing member with members.already_member', async () => {
    const { ctx, owner } = await setup()
    const agent = await seedMember(ctx, 'agent', { email: 'sam@lumen.example' })

    await expect(
      ctx.app.members.add.execute(owner.actor, {
        name: 'Sam',
        email: agent.email,
        role: 'agent',
        initialPassword: 'whatever-password',
      }),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'members.already_member' })
  })

  it('validates the initial password for new users only', async () => {
    const { ctx, owner } = await setup()

    await expect(
      ctx.app.members.add.execute(owner.actor, {
        ...newPerson,
        initialPassword: 'short',
        role: 'agent',
      }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'user.weak_password' })
  })

  it('lets an admin add agents and requesters but not admins', async () => {
    const { ctx, owner } = await setup()
    const admin = await ctx.app.members.add.execute(owner.actor, {
      ...newPerson,
      role: 'admin',
    })
    const adminActor = { ...owner.actor, userId: admin.user.id, role: 'admin' as const }

    await expect(
      ctx.app.members.add.execute(adminActor, {
        name: 'Agent Smith',
        email: 'smith@lumen.example',
        role: 'agent',
        initialPassword: 'agent-password-1',
      }),
    ).resolves.toMatchObject({ role: 'agent' })

    await expect(
      ctx.app.members.add.execute(adminActor, {
        name: 'Second Admin',
        email: 'second@lumen.example',
        role: 'admin',
        initialPassword: 'admin-password-2',
      }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'members.owner_required' })
  })

  it('forbids agents from adding members', async () => {
    const { ctx } = await setup()
    const agent = await seedMember(ctx, 'agent')

    await expect(
      ctx.app.members.add.execute(agent.actor, { ...newPerson, role: 'agent' }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'permission.member:manage' })
  })
})

describe('members: role changes', () => {
  it('lets an owner promote an agent and publishes member.updated', async () => {
    const { ctx, owner } = await setup()
    const agent = await seedMember(ctx, 'agent')

    const updated = await ctx.app.members.changeRole.execute(owner.actor, {
      userId: agent.actor.userId,
      role: 'admin',
    })

    expect(updated.role).toBe('admin')
    expect(ctx.deps.events.events).toContainEqual(
      expect.objectContaining({
        type: 'member.updated',
        userId: agent.actor.userId,
        role: 'admin',
      }),
    )
  })

  it('refuses to demote the last owner', async () => {
    const { ctx, owner } = await setup()

    await expect(
      ctx.app.members.changeRole.execute(owner.actor, {
        userId: owner.actor.userId,
        role: 'agent',
      }),
    ).rejects.toMatchObject({ kind: 'conflict', code: 'members.last_owner' })
  })

  it('reports a member of another organization as not found', async () => {
    const { ctx, owner } = await setup()
    const outsider = await seedMember(ctx, 'agent', { organizationId: 'org-other' })

    await expect(
      ctx.app.members.changeRole.execute(owner.actor, {
        userId: outsider.actor.userId,
        role: 'requester',
      }),
    ).rejects.toMatchObject({ kind: 'not_found', code: 'member.not_found' })
  })

  it('stops an admin from promoting an agent to admin', async () => {
    const { ctx } = await setup()
    const admin = await seedMember(ctx, 'admin', { email: 'admin@lumen.example' })
    const agent = await seedMember(ctx, 'agent')

    await expect(
      ctx.app.members.changeRole.execute(admin.actor, {
        userId: agent.actor.userId,
        role: 'admin',
      }),
    ).rejects.toMatchObject({ code: 'members.owner_required' })
  })
})

describe('members: removal', () => {
  it('removes a member and revokes their sessions in this organization', async () => {
    const { ctx, owner } = await setup()
    const agent = await seedMember(ctx, 'agent', { email: 'sam@lumen.example' })
    const session = await ctx.app.identity.signIn.execute({
      email: agent.email,
      password: agent.password,
    })

    await ctx.app.members.remove.execute(owner.actor, { userId: agent.actor.userId })

    await expect(ctx.app.identity.authenticate.execute(session.token)).rejects.toMatchObject({
      kind: 'unauthenticated',
    })
    expect(ctx.deps.events.events).toContainEqual(
      expect.objectContaining({ type: 'member.removed', userId: agent.actor.userId }),
    )
  })

  it('keeps a removed user sessions in other organizations', async () => {
    const { ctx, owner } = await setup()
    const shared = await seedMember(ctx, 'agent', { email: 'shared@example.test' })
    await seedMember(ctx, 'owner', {
      organizationId: 'org-other',
      email: 'other-owner@example.test',
    })
    await ctx.deps.uow.run((repos) =>
      repos.memberships.insert({
        organizationId: asOrganizationId('org-other'),
        userId: shared.actor.userId,
        role: 'agent',
        createdAt: ctx.deps.clock.now(),
      }),
    )
    const session = await ctx.app.identity.signIn.execute({
      email: shared.email,
      password: shared.password,
      organizationId: 'org-other',
    })

    await ctx.app.members.remove.execute(owner.actor, { userId: shared.actor.userId })

    await expect(ctx.app.identity.authenticate.execute(session.token)).resolves.toMatchObject({
      actor: { organizationId: 'org-other' },
    })
  })

  it('refuses to remove yourself', async () => {
    const { ctx, owner } = await setup()
    await ctx.app.members.add.execute(owner.actor, { ...newPerson, role: 'owner' })

    await expect(
      ctx.app.members.remove.execute(owner.actor, { userId: owner.actor.userId }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'members.cannot_remove_self' })
  })

  it('stops an admin from removing an owner', async () => {
    const { ctx, owner } = await setup()
    await ctx.app.members.add.execute(owner.actor, { ...newPerson, role: 'owner' })
    const admin = await seedMember(ctx, 'admin')

    await expect(
      ctx.app.members.remove.execute(admin.actor, { userId: owner.actor.userId }),
    ).rejects.toMatchObject({ code: 'members.owner_required' })
  })
})
