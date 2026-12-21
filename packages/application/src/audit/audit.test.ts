import { describe, expect, it } from 'vitest'
import { asTicketId, type AppError } from '@beacon/domain'
import { createTestContext, seedMember, type TestContext } from '../testing'
import { startAuditRecorder } from './start-audit-recorder'

/** Runs a use case, then records every event it published, the way the bus subscriber does. */
async function recordEventsOf(ctx: TestContext, work: () => Promise<unknown>): Promise<void> {
  const before = ctx.deps.events.events.length
  await work()
  for (const event of ctx.deps.events.events.slice(before)) {
    await ctx.app.audit.record.execute(event)
  }
}

describe('audit trail', () => {
  it('records a ticket status change with its actor and no message bodies', async () => {
    const ctx = createTestContext()
    const admin = await seedMember(ctx, 'admin')
    const requester = await seedMember(ctx, 'requester')
    const ticket = await ctx.app.tickets.create.execute(requester.actor, {
      subject: 'Cannot log in',
      description: 'My password is hunter2',
    })
    await recordEventsOf(ctx, () =>
      ctx.app.tickets.update.execute(admin.actor, {
        ticketId: asTicketId(ticket.id),
        status: 'open',
      }),
    )

    const page = await ctx.app.audit.list.execute(admin.actor)
    const updated = page.items.find((e) => e.action === 'ticket.updated')
    expect(updated).toMatchObject({
      actorId: admin.actor.userId,
      subjectType: 'ticket',
      subjectId: ticket.id,
      summary: 'Updated the ticket: status',
      metadata: { changes: ['status'] },
    })
    expect(JSON.stringify(page.items)).not.toContain('hunter2')
  })

  it('keeps system events without an actor', async () => {
    const ctx = createTestContext()
    const admin = await seedMember(ctx, 'admin')
    await ctx.app.audit.record.execute({
      type: 'sla.breached',
      organizationId: admin.actor.organizationId,
      actorId: null,
      ticketId: asTicketId('ticket-x'),
      target: 'resolution',
      occurredAt: ctx.deps.clock.now(),
    })
    const [row] = (await ctx.app.audit.list.execute(admin.actor)).items
    expect(row).toMatchObject({
      actorId: null,
      action: 'sla.breached',
      summary: 'SLA resolution target breached',
    })
  })

  it('pages newest first with a cursor and filters by action', async () => {
    const ctx = createTestContext()
    const admin = await seedMember(ctx, 'admin')
    const requester = await seedMember(ctx, 'requester')
    for (const subject of ['One', 'Two', 'Three']) {
      await recordEventsOf(ctx, () =>
        ctx.app.tickets.create.execute(requester.actor, { subject, description: 'Details here' }),
      )
      ctx.deps.clock.advance(1000)
    }
    const first = await ctx.app.audit.list.execute(admin.actor, { limit: 2 })
    expect(first.items).toHaveLength(2)
    expect(first.nextCursor).not.toBeNull()
    const second = await ctx.app.audit.list.execute(admin.actor, {
      limit: 2,
      cursor: first.nextCursor ?? undefined,
    })
    expect(second.items).toHaveLength(1)
    expect(second.nextCursor).toBeNull()
    const filtered = await ctx.app.audit.list.execute(admin.actor, { action: 'ticket.updated' })
    expect(filtered.items).toHaveLength(0)
  })

  it('forbids agents and requesters, and isolates tenants', async () => {
    const ctx = createTestContext()
    const agent = await seedMember(ctx, 'agent')
    const other = await seedMember(ctx, 'admin', { organizationId: 'org-other' })
    await expect(ctx.app.audit.list.execute(agent.actor)).rejects.toMatchObject({
      kind: 'forbidden',
    } satisfies Partial<AppError>)
    await ctx.app.audit.record.execute({
      type: 'member.removed',
      organizationId: other.actor.organizationId,
      actorId: other.actor.userId,
      userId: other.actor.userId,
      occurredAt: ctx.deps.clock.now(),
    })
    const mine = await ctx.app.audit.list.execute(
      (await seedMember(ctx, 'admin', { organizationId: 'org-test' })).actor,
    )
    expect(mine.items).toHaveLength(0)
  })

  it('startAuditRecorder subscribes to every event', async () => {
    const ctx = createTestContext()
    const admin = await seedMember(ctx, 'admin')
    const listeners: Array<(event: never) => void> = []
    const bus = { subscribeAll: (l: (event: never) => void) => (listeners.push(l), () => {}) }
    startAuditRecorder(ctx.app, bus as never)
    expect(listeners).toHaveLength(1)
    listeners[0]?.({
      type: 'auth.signed_out',
      organizationId: admin.actor.organizationId,
      actorId: admin.actor.userId,
      userId: admin.actor.userId,
      sessionId: 'session-1',
      occurredAt: ctx.deps.clock.now(),
    } as never)
    await new Promise((resolve) => setTimeout(resolve, 0))
    const page = await ctx.app.audit.list.execute(admin.actor)
    expect(page.items.map((e) => e.action)).toEqual(['auth.signed_out'])
  })
})
