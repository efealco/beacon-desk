import { describe, expect, it } from 'vitest'
import { createTestContext, seedMember } from '../testing'

const input = {
  name: '  Ada Park ',
  email: 'Ada@Lumen.example',
  password: 'correct horse battery',
  organizationName: 'Lumen Labs',
}

describe('sign-up', () => {
  it('creates the user, organization and owner membership, and returns a session', async () => {
    const ctx = createTestContext()

    const result = await ctx.app.identity.signUp.execute(input)

    expect(result.actor).toMatchObject({ role: 'owner' })
    expect(result.user).toMatchObject({ email: 'ada@lumen.example', name: 'Ada Park' })
    expect(result.organization).toMatchObject({ name: 'Lumen Labs', slug: 'lumen-labs' })
    expect(result.user.passwordHash).not.toContain(input.password)

    const auth = await ctx.app.identity.authenticate.execute(result.token)
    expect(auth.actor).toEqual(result.actor)
  })

  it('appends a numeric suffix when the organization slug is taken', async () => {
    const ctx = createTestContext()
    const first = await ctx.app.identity.signUp.execute(input)
    const second = await ctx.app.identity.signUp.execute({
      ...input,
      email: 'grace@lumen.example',
      name: 'Grace Hopper',
    })
    const third = await ctx.app.identity.signUp.execute({
      ...input,
      email: 'linus@lumen.example',
      name: 'Linus T',
    })

    expect(first.organization.slug).toBe('lumen-labs')
    expect(second.organization.slug).toBe('lumen-labs-2')
    expect(third.organization.slug).toBe('lumen-labs-3')
  })

  it('rejects an email that already has an account', async () => {
    const ctx = createTestContext()
    await ctx.app.identity.signUp.execute(input)

    await expect(ctx.app.identity.signUp.execute(input)).rejects.toMatchObject({
      kind: 'conflict',
      code: 'user.email_taken',
    })
  })

  it('rejects a weak password and an organization name that is too short', async () => {
    const ctx = createTestContext()

    await expect(
      ctx.app.identity.signUp.execute({ ...input, password: 'short' }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'user.weak_password' })
    await expect(
      ctx.app.identity.signUp.execute({ ...input, password: 'ada@lumen.example' }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'user.weak_password' })
    await expect(
      ctx.app.identity.signUp.execute({ ...input, organizationName: 'X' }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'organization.invalid_name' })
  })

  it('leaves nothing behind when a step fails', async () => {
    const ctx = createTestContext()
    await seedMember(ctx, 'owner', { email: 'taken@example.test' })

    await expect(
      ctx.app.identity.signUp.execute({ ...input, email: 'taken@example.test' }),
    ).rejects.toMatchObject({ code: 'user.email_taken' })
    expect(ctx.deps.uow.tables.organizations.size).toBe(1)
    expect(ctx.deps.uow.tables.sessions.size).toBe(0)
  })
})
