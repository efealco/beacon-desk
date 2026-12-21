import { describe, expect, it } from 'vitest'
import { asTicketId } from '@beacon/domain'
import { createTestContext, seedMember, type TestContext } from '../testing'
import type { SeededMember } from '../testing'

interface Scenario {
  readonly ctx: TestContext
  readonly agent: SeededMember
  readonly otherAgent: SeededMember
  readonly requester: SeededMember
  readonly ticketId: ReturnType<typeof asTicketId>
}

/** One ticket raised by a requester, with an agent and a second agent in the same org. */
async function scenario(): Promise<Scenario> {
  const ctx = createTestContext()
  const requester = await seedMember(ctx, 'requester')
  const agent = await seedMember(ctx, 'agent')
  const otherAgent = await seedMember(ctx, 'agent')
  const ticket = await ctx.app.tickets.create.execute(requester.actor, {
    subject: 'Invoice is wrong',
    description: 'I was charged twice.',
  })
  return { ctx, agent, otherAgent, requester, ticketId: asTicketId(ticket.id) }
}

describe('UpdateTicket', () => {
  it('changes status, priority and assignee in one call and publishes ticket.updated', async () => {
    const { ctx, agent, otherAgent, ticketId } = await scenario()

    const updated = await ctx.app.tickets.update.execute(agent.actor, {
      ticketId,
      status: 'open',
      priority: 'high',
      assigneeId: otherAgent.actor.userId,
    })

    expect(updated).toMatchObject({
      status: 'open',
      priority: 'high',
      assigneeId: otherAgent.actor.userId,
    })
    expect(ctx.deps.events.events.at(-1)).toMatchObject({
      type: 'ticket.updated',
      ticketId,
      changes: ['status', 'priority', 'assigneeId'],
    })
  })

  it('treats every field as optional and publishes nothing when nothing changes', async () => {
    const { ctx, agent, ticketId } = await scenario()
    const before = ctx.deps.events.events.length

    const unchanged = await ctx.app.tickets.update.execute(agent.actor, { ticketId })

    expect(unchanged.status).toBe('new')
    expect(ctx.deps.events.events).toHaveLength(before)
  })

  it('unassigns with a null assignee', async () => {
    const { ctx, agent, ticketId } = await scenario()
    await ctx.app.tickets.update.execute(agent.actor, { ticketId, assigneeId: agent.actor.userId })

    const cleared = await ctx.app.tickets.update.execute(agent.actor, {
      ticketId,
      assigneeId: null,
    })

    expect(cleared.assigneeId).toBeNull()
  })

  it('forbids requesters from updating their own ticket', async () => {
    const { ctx, requester, ticketId } = await scenario()

    await expect(
      ctx.app.tickets.update.execute(requester.actor, { ticketId, priority: 'urgent' }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'permission.ticket:update' })
  })

  it('rejects an assignee who is not a staff member of the organization', async () => {
    const { ctx, agent, requester, ticketId } = await scenario()

    await expect(
      ctx.app.tickets.update.execute(agent.actor, {
        ticketId,
        assigneeId: requester.actor.userId,
      }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'ticket.invalid_assignee' })
  })

  it('rejects an assignee from another organization', async () => {
    const { ctx, agent, ticketId } = await scenario()
    const outsider = await seedMember(ctx, 'agent', { organizationId: 'org-other' })

    await expect(
      ctx.app.tickets.update.execute(agent.actor, { ticketId, assigneeId: outsider.actor.userId }),
    ).rejects.toMatchObject({ code: 'ticket.invalid_assignee' })
  })

  it('rejects an invalid status transition and changes nothing', async () => {
    const { ctx, agent, ticketId } = await scenario()
    await ctx.app.tickets.update.execute(agent.actor, { ticketId, status: 'closed' })

    await expect(
      ctx.app.tickets.update.execute(agent.actor, { ticketId, status: 'open', priority: 'urgent' }),
    ).rejects.toMatchObject({ code: 'ticket.invalid_transition' })
    expect((await ctx.app.tickets.get.execute(agent.actor, ticketId)).priority).toBe('normal')
  })

  it('hides a ticket from another organization as not found', async () => {
    const { ctx, ticketId } = await scenario()
    const stranger = await seedMember(ctx, 'owner', { organizationId: 'org-other' })

    await expect(
      ctx.app.tickets.update.execute(stranger.actor, { ticketId, priority: 'low' }),
    ).rejects.toMatchObject({ kind: 'not_found' })
  })
})

describe('AddTicketMessage', () => {
  it('lets a requester reply publicly and records no first response', async () => {
    const { ctx, requester, ticketId } = await scenario()

    const message = await ctx.app.tickets.addMessage.execute(requester.actor, {
      ticketId,
      body: 'Any update?',
    })

    expect(message).toMatchObject({ visibility: 'public', authorId: requester.actor.userId })
    expect(
      (await ctx.app.tickets.get.execute(requester.actor, ticketId)).firstResponseAt,
    ).toBeNull()
    expect(ctx.deps.events.events.at(-1)).toMatchObject({
      type: 'ticket.message_added',
      ticketId,
      messageId: message.id,
      visibility: 'public',
    })
  })

  it('forbids requesters from writing internal notes', async () => {
    const { ctx, requester, ticketId } = await scenario()

    await expect(
      ctx.app.tickets.addMessage.execute(requester.actor, {
        ticketId,
        body: 'Secret',
        visibility: 'internal',
      }),
    ).rejects.toMatchObject({ kind: 'forbidden', code: 'permission.ticket:internal-note' })
  })

  it('sets firstResponseAt once, on the first public staff reply, and moves new to open', async () => {
    const { ctx, agent, requester, ticketId } = await scenario()
    const first = new Date(ctx.deps.clock.now())

    await ctx.app.tickets.addMessage.execute(agent.actor, { ticketId, body: 'On it.' })
    ctx.deps.clock.advance(60_000)
    await ctx.app.tickets.addMessage.execute(agent.actor, { ticketId, body: 'Still on it.' })

    const ticket = await ctx.app.tickets.get.execute(requester.actor, ticketId)
    expect(ticket.status).toBe('open')
    expect(ticket.firstResponseAt).toEqual(first)
  })

  it('does not count an internal note as a first response', async () => {
    const { ctx, agent, ticketId } = await scenario()

    await ctx.app.tickets.addMessage.execute(agent.actor, {
      ticketId,
      body: 'Checking the logs.',
      visibility: 'internal',
    })

    const ticket = await ctx.app.tickets.get.execute(agent.actor, ticketId)
    expect(ticket).toMatchObject({ status: 'new', firstResponseAt: null })
  })

  it('reopens a resolved ticket when the requester replies', async () => {
    const { ctx, agent, requester, ticketId } = await scenario()
    await ctx.app.tickets.update.execute(agent.actor, { ticketId, status: 'resolved' })

    await ctx.app.tickets.addMessage.execute(requester.actor, { ticketId, body: 'Not fixed.' })

    const ticket = await ctx.app.tickets.get.execute(requester.actor, ticketId)
    expect(ticket).toMatchObject({ status: 'open', resolvedAt: null })
  })

  it('rejects a requester reply on a closed ticket and stores nothing', async () => {
    const { ctx, agent, requester, ticketId } = await scenario()
    await ctx.app.tickets.update.execute(agent.actor, { ticketId, status: 'closed' })

    await expect(
      ctx.app.tickets.addMessage.execute(requester.actor, { ticketId, body: 'Hello?' }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'ticket.closed' })
    expect(await ctx.app.tickets.listMessages.execute(agent.actor, ticketId)).toEqual([])
  })

  it('rejects an empty body', async () => {
    const { ctx, agent, ticketId } = await scenario()

    await expect(
      ctx.app.tickets.addMessage.execute(agent.actor, { ticketId, body: '  ' }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'ticket.invalid_message' })
  })

  it('hides a ticket from another requester as not found', async () => {
    const { ctx, ticketId } = await scenario()
    const stranger = await seedMember(ctx, 'requester')

    await expect(
      ctx.app.tickets.addMessage.execute(stranger.actor, { ticketId, body: 'Hi' }),
    ).rejects.toMatchObject({ kind: 'not_found' })
  })
})

describe('ListTicketMessages', () => {
  it('returns the conversation oldest first, with internal notes only for staff', async () => {
    const { ctx, agent, requester, ticketId } = await scenario()
    await ctx.app.tickets.addMessage.execute(requester.actor, { ticketId, body: 'First' })
    ctx.deps.clock.advance(1_000)
    await ctx.app.tickets.addMessage.execute(agent.actor, {
      ticketId,
      body: 'Internal',
      visibility: 'internal',
    })
    ctx.deps.clock.advance(1_000)
    await ctx.app.tickets.addMessage.execute(agent.actor, { ticketId, body: 'Second' })

    const staffView = await ctx.app.tickets.listMessages.execute(agent.actor, ticketId)
    const requesterView = await ctx.app.tickets.listMessages.execute(requester.actor, ticketId)

    expect(staffView.map((m) => m.body)).toEqual(['First', 'Internal', 'Second'])
    expect(requesterView.map((m) => m.body)).toEqual(['First', 'Second'])
  })

  it('hides messages of another organization as not found', async () => {
    const { ctx, ticketId } = await scenario()
    const stranger = await seedMember(ctx, 'owner', { organizationId: 'org-other' })

    await expect(
      ctx.app.tickets.listMessages.execute(stranger.actor, ticketId),
    ).rejects.toMatchObject({ kind: 'not_found' })
  })

  it("hides another requester's conversation as not found", async () => {
    const { ctx, ticketId } = await scenario()
    const other = await seedMember(ctx, 'requester')

    await expect(ctx.app.tickets.listMessages.execute(other.actor, ticketId)).rejects.toMatchObject(
      {
        kind: 'not_found',
      },
    )
  })
})
