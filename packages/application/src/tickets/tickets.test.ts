import { describe, expect, it } from 'vitest'
import { asTicketId } from '@beacon/domain'
import { createTestContext, seedMember } from '../testing'

describe('ticket use cases', () => {
  it('creates a ticket, stores it and publishes ticket.created', async () => {
    const ctx = createTestContext()
    const { actor } = await seedMember(ctx, 'requester')

    const ticket = await ctx.app.tickets.create.execute(actor, {
      subject: 'Invoice is wrong',
      description: 'I was charged twice.',
      priority: 'urgent',
    })

    expect(ticket).toMatchObject({ status: 'new', requesterId: actor.userId })
    expect(ticket.priority).toBe('normal') // requesters cannot set priority
    expect(ctx.deps.events.events).toEqual([
      expect.objectContaining({ type: 'ticket.created', ticketId: ticket.id }),
    ])
  })

  it('lets staff list every ticket but requesters only their own', async () => {
    const ctx = createTestContext()
    const alice = await seedMember(ctx, 'requester')
    const bob = await seedMember(ctx, 'requester')
    const agent = await seedMember(ctx, 'agent')

    await ctx.app.tickets.create.execute(alice.actor, { subject: 'Alice issue', description: 'a' })
    await ctx.app.tickets.create.execute(bob.actor, { subject: 'Bob issue', description: 'b' })

    const staffView = await ctx.app.tickets.list.execute(agent.actor)
    const aliceView = await ctx.app.tickets.list.execute(alice.actor)

    expect(staffView.items).toHaveLength(2)
    expect(aliceView.items.map((t) => t.subject)).toEqual(['Alice issue'])
  })

  it('paginates newest first with a cursor', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    for (const n of [1, 2, 3]) {
      await ctx.app.tickets.create.execute(agent.actor, {
        subject: `Ticket ${n}`,
        description: 'x',
      })
      ctx.deps.clock.advance(1_000)
    }

    const first = await ctx.app.tickets.list.execute(agent.actor, { limit: 2 })
    const second = await ctx.app.tickets.list.execute(agent.actor, {
      limit: 2,
      cursor: first.nextCursor ?? '',
    })

    expect(first.items.map((t) => t.subject)).toEqual(['Ticket 3', 'Ticket 2'])
    expect(second.items.map((t) => t.subject)).toEqual(['Ticket 1'])
    expect(second.nextCursor).toBeNull()
  })

  it("hides another requester's ticket as not found", async () => {
    const ctx = createTestContext()
    const alice = await seedMember(ctx, 'requester')
    const bob = await seedMember(ctx, 'requester')
    const ticket = await ctx.app.tickets.create.execute(alice.actor, {
      subject: 'Private',
      description: 'x',
    })

    await expect(
      ctx.app.tickets.get.execute(bob.actor, asTicketId(ticket.id)),
    ).rejects.toMatchObject({
      kind: 'not_found',
    })
  })

  it('rolls back nothing on validation failure and publishes no event', async () => {
    const ctx = createTestContext()
    const { actor } = await seedMember(ctx, 'agent')

    await expect(
      ctx.app.tickets.create.execute(actor, { subject: '', description: 'x' }),
    ).rejects.toMatchObject({
      code: 'ticket.invalid_subject',
    })
    expect(ctx.deps.events.events).toEqual([])
  })

  describe('list filters', () => {
    async function seeded() {
      const ctx = createTestContext()
      const requester = await seedMember(ctx, 'requester')
      const agent = await seedMember(ctx, 'agent')
      const create = (subject: string, description: string) =>
        ctx.app.tickets.create.execute(requester.actor, { subject, description })
      const billing = await create('Duplicate CHARGE on invoice', 'Two captures.')
      await create('Export cuts off', 'Stops at 10,000 rows (100%_done).')
      await create('Login_spinner', 'Sign-in spins.')
      await ctx.app.tickets.update.execute(agent.actor, {
        ticketId: asTicketId(billing.id),
        assigneeId: agent.actor.userId,
        priority: 'high',
      })
      return { ctx, agent, requester, billing }
    }

    it('filters by assignee: me, unassigned and a specific user', async () => {
      const { ctx, agent } = await seeded()

      const mine = await ctx.app.tickets.list.execute(agent.actor, { assignee: 'me' })
      const unassigned = await ctx.app.tickets.list.execute(agent.actor, { assignee: 'unassigned' })
      const byId = await ctx.app.tickets.list.execute(agent.actor, {
        assignee: agent.actor.userId,
      })

      expect(mine.items.map((t) => t.subject)).toEqual(['Duplicate CHARGE on invoice'])
      expect(unassigned.items).toHaveLength(2)
      expect(byId.items).toHaveLength(1)
    })

    it('filters by priority', async () => {
      const { ctx, agent } = await seeded()

      const high = await ctx.app.tickets.list.execute(agent.actor, { priority: 'high' })

      expect(high.items.map((t) => t.subject)).toEqual(['Duplicate CHARGE on invoice'])
    })

    it('searches subject and description case-insensitively, with % and _ taken literally', async () => {
      const { ctx, agent } = await seeded()
      const search = (q: string) => ctx.app.tickets.list.execute(agent.actor, { q })

      expect((await search('charge')).items).toHaveLength(1)
      expect((await search('10,000')).items).toHaveLength(1)
      expect((await search('100%_done')).items).toHaveLength(1)
      expect((await search('login_spinner')).items).toHaveLength(1)
      expect((await search('   ')).items).toHaveLength(3)
    })

    it('combines filters and status', async () => {
      const { ctx, agent } = await seeded()
      const page = await ctx.app.tickets.list.execute(agent.actor, {
        status: 'new',
        assignee: 'unassigned',
        q: 'export',
      })

      expect(page.items.map((t) => t.subject)).toEqual(['Export cuts off'])
    })
  })
})
