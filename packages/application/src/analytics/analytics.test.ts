import { describe, expect, it } from 'vitest'
import { asOrganizationId, asTicketId, asUserId, openTicket, type Actor } from '@beacon/domain'
import { createTestContext, seedMember, type TestContext } from '../testing'
import { presentOverview } from './get-overview'

const MIN = 60_000
const DAY = 86_400_000
/** FixedClock starts at 2026-01-01T09:00Z, so the default window is 2025-12-03..2026-01-01. */
const NOW = new Date('2026-01-01T09:00:00.000Z')

async function setup() {
  const ctx = createTestContext()
  const owner = await seedMember(ctx, 'owner', { email: 'owner@lumen.example' })
  const agent = await seedMember(ctx, 'agent', { email: 'sam@lumen.example' })
  const requester = await seedMember(ctx, 'requester', { email: 'riley@lumen.example' })
  return { ctx, owner, agent, requester }
}

/** Inserts a ticket straight into the in-memory tables, so each fixture is exact. */
function addTicket(
  ctx: TestContext,
  {
    id,
    organizationId,
    createdAt,
    priority = 'normal',
    status = 'open',
    firstResponseAt = null,
    resolvedAt = null,
  }: {
    id: number
    organizationId: string
    createdAt: Date
    priority?: 'low' | 'normal' | 'high' | 'urgent'
    status?: 'new' | 'open' | 'pending' | 'resolved' | 'closed'
    firstResponseAt?: Date | null
    resolvedAt?: Date | null
  },
) {
  const ticket = {
    ...openTicket(
      {
        id: asTicketId(`00000000-0000-4000-8000-${String(id).padStart(12, '0')}`),
        organizationId: asOrganizationId(organizationId),
        requesterId: asUserId('00000000-0000-4000-8000-0000000000c1'),
        subject: `Ticket ${id}`,
        description: 'Something is wrong.',
        priority,
      },
      createdAt,
    ),
    status,
    firstResponseAt,
    resolvedAt,
  }
  ctx.deps.uow.tables.tickets.set(ticket.id, ticket)
  return ticket
}

const at = (base: Date, minutes: number) => new Date(base.getTime() + minutes * MIN)

describe('analytics: overview', () => {
  it('forbids agents and requesters, who never see the dashboard', async () => {
    const { ctx, agent, requester } = await setup()
    await expect(ctx.app.analytics.getOverview.execute(agent.actor)).rejects.toMatchObject({
      kind: 'forbidden',
      code: 'permission.analytics:read',
    })
    await expect(ctx.app.analytics.getOverview.execute(requester.actor)).rejects.toMatchObject({
      kind: 'forbidden',
    })
  })

  it('lets owners and admins read it with the default 30-day window', async () => {
    const { ctx, owner } = await setup()
    const overview = await ctx.app.analytics.getOverview.execute(owner.actor)
    expect(overview.range).toEqual({ from: '2025-12-03', to: '2026-01-01', days: 30 })
    expect(overview.tickets.volumeByDay).toHaveLength(30)
    expect(overview.tickets.backlogByStatus.map((b) => b.status)).toEqual([
      'new',
      'open',
      'pending',
      'resolved',
      'closed',
    ])
  })

  it('rejects an invalid window before touching the data', async () => {
    const { ctx, owner } = await setup()
    await expect(
      ctx.app.analytics.getOverview.execute(owner.actor, { from: '2026-01-05', to: '2026-01-01' }),
    ).rejects.toMatchObject({ kind: 'validation', code: 'analytics.invalid_range' })
  })

  it('computes exact medians, volume and SLA outcomes from hand-built tickets', async () => {
    const { ctx, owner } = await setup()
    const orgId = owner.actor.organizationId
    // Two normal-priority tickets created on 2025-12-31, one on 2025-12-30.
    const dayA = new Date('2025-12-31T10:00:00.000Z')
    // Normal: first response target 480 min, resolution 4320 min.
    // 1: replies after 60 min (met), resolved after 120 min (met).
    addTicket(ctx, {
      id: 1,
      organizationId: orgId,
      createdAt: dayA,
      status: 'resolved',
      firstResponseAt: at(dayA, 60),
      resolvedAt: at(dayA, 120),
    })
    // 2: replies after 600 min (breached), still open.
    addTicket(ctx, {
      id: 2,
      organizationId: orgId,
      createdAt: dayA,
      status: 'open',
      firstResponseAt: at(dayA, 600),
    })
    // 3: no reply and resolved, so its first response is paused; resolved after 5000 min.
    const dayB = new Date('2025-12-30T00:00:00.000Z')
    addTicket(ctx, {
      id: 3,
      organizationId: orgId,
      createdAt: dayB,
      status: 'resolved',
      resolvedAt: at(dayB, 5000),
    })

    const overview = await ctx.app.analytics.getOverview.execute(owner.actor, {
      from: '2025-12-30',
      to: '2025-12-31',
    })

    expect(overview.range.days).toBe(2)
    expect(overview.tickets.created).toBe(3)
    expect(overview.tickets.volumeByDay).toEqual([
      { day: '2025-12-30', created: 1 },
      { day: '2025-12-31', created: 2 },
    ])
    // First response minutes: 60, 600 -> median 330. Resolution: 120, 5000 -> median 2560.
    expect(overview.responseTimes.firstResponse).toEqual({ medianMinutes: 330, sample: 2 })
    expect(overview.responseTimes.resolution).toEqual({ medianMinutes: 2560, sample: 2 })
    // First response: ticket 1 met, ticket 2 breached. Ticket 3 was resolved without a reply,
    // so its target is paused (not measured) and it stays out of the rate.
    expect(overview.sla.firstResponse).toMatchObject({ met: 1, breached: 1, rate: 0.5 })
    // Resolution: ticket 1 met, ticket 3 breached (resolved after 4320), ticket 2 not yet due.
    expect(overview.sla.resolution).toMatchObject({ met: 1, breached: 1, rate: 0.5 })
  })

  it('zero-fills empty days and reports no medians when nothing was measured', async () => {
    const { ctx, owner } = await setup()
    const overview = await ctx.app.analytics.getOverview.execute(owner.actor, {
      from: '2025-12-28',
      to: '2025-12-29',
    })
    expect(overview.tickets.volumeByDay).toEqual([
      { day: '2025-12-28', created: 0 },
      { day: '2025-12-29', created: 0 },
    ])
    expect(overview.responseTimes.firstResponse).toEqual({ medianMinutes: null, sample: 0 })
    expect(overview.sla.firstResponse).toMatchObject({ measured: 0, rate: null })
    expect(overview.ai.acceptanceRate).toBeNull()
  })

  it('does not count tickets created outside the window', async () => {
    const { ctx, owner } = await setup()
    const orgId = owner.actor.organizationId
    addTicket(ctx, {
      id: 10,
      organizationId: orgId,
      createdAt: new Date('2025-12-20T10:00:00.000Z'),
      status: 'resolved',
      firstResponseAt: new Date('2025-12-20T11:00:00.000Z'),
    })
    // The window ends at the exclusive midnight, so 2026-01-02 is outside it.
    addTicket(ctx, {
      id: 11,
      organizationId: orgId,
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
    })
    const overview = await ctx.app.analytics.getOverview.execute(owner.actor, {
      from: '2025-12-25',
      to: '2026-01-01',
    })
    expect(overview.tickets.created).toBe(0)
    // Backlog is not range-bound: both tickets count as current work.
    expect(overview.tickets.backlogByStatus.find((b) => b.status === 'open')?.count).toBe(1)
    expect(overview.tickets.backlogByStatus.find((b) => b.status === 'resolved')?.count).toBe(1)
  })

  it('isolates tenants: other organizations never leak into the numbers', async () => {
    const { ctx, owner } = await setup()
    const other = await seedMember(ctx, 'owner', {
      organizationId: 'org-other',
      email: 'other@example.test',
    })
    addTicket(ctx, {
      id: 20,
      organizationId: other.actor.organizationId,
      createdAt: new Date('2025-12-31T10:00:00.000Z'),
    })
    const overview = await ctx.app.analytics.getOverview.execute(owner.actor, {
      from: '2025-12-31',
      to: '2025-12-31',
    })
    expect(overview.tickets.created).toBe(0)
  })

  it('computes the AI acceptance rate and spend from the window only', async () => {
    const { ctx, owner } = await setup()
    const actor: Actor = owner.actor
    const inWindow = new Date('2025-12-31T12:00:00.000Z')
    const suggestion = (id: number, status: 'accepted' | 'rejected' | 'failed' | 'pending') => ({
      id: `00000000-0000-4000-8000-${String(100 + id).padStart(12, '0')}`,
      organizationId: actor.organizationId,
      ticketId: asTicketId('00000000-0000-4000-8000-000000000001'),
      kind: 'triage',
      status,
      provider: 'demo',
      createdAt: inWindow,
      decidedAt: status === 'accepted' || status === 'rejected' ? inWindow : null,
      decidedBy: null,
      payload: {
        category: 'other',
        suggestedPriority: 'normal',
        sentiment: 'neutral',
        summary: 'x',
      },
    })
    ;[
      suggestion(1, 'accepted'),
      suggestion(2, 'accepted'),
      suggestion(3, 'rejected'),
      suggestion(4, 'failed'),
      suggestion(5, 'pending'),
    ].forEach((row) => ctx.deps.uow.tables.aiSuggestions.set(row.id, row as never))
    ctx.deps.uow.tables.aiUsage.push(
      {
        organizationId: actor.organizationId,
        kind: 'triage',
        provider: 'demo',
        model: 'demo',
        inputTokens: 1000,
        outputTokens: 200,
        latencyMs: 10,
        estimatedCostUsd: 0.008,
        createdAt: inWindow,
      },
      {
        organizationId: actor.organizationId,
        kind: 'reply',
        provider: 'demo',
        model: 'demo',
        inputTokens: 500,
        outputTokens: 100,
        latencyMs: 10,
        estimatedCostUsd: 0.004,
        // Outside the window: 2025-11-01.
        createdAt: new Date('2025-11-01T00:00:00.000Z'),
      },
    )

    const overview = await ctx.app.analytics.getOverview.execute(actor, {
      from: '2025-12-31',
      to: '2025-12-31',
    })

    expect(overview.ai).toMatchObject({
      suggestionsCreated: 5,
      accepted: 2,
      rejected: 1,
      failed: 1,
      pending: 1,
      acceptanceRate: 2 / 3,
      calls: 1,
      inputTokens: 1000,
      outputTokens: 200,
    })
    expect(overview.ai.estimatedCostUsd).toBeCloseTo(0.008, 9)
  })
})

describe('analytics: presentation', () => {
  it('lists every status in a fixed order, even when none exist', () => {
    const presented = presentOverview(
      {
        from: '2026-01-01',
        to: '2026-01-01',
        days: 1,
        startsAt: NOW,
        endsAt: new Date(NOW.getTime() + DAY),
      },
      {
        volume: [{ day: '2026-01-01', created: 0 }],
        backlog: { new: 0, open: 0, pending: 0, resolved: 0, closed: 0 },
        firstResponse: { medianMinutes: null, sample: 0 },
        resolution: { medianMinutes: null, sample: 0 },
        sla: { firstResponse: { met: 0, breached: 0 }, resolution: { met: 0, breached: 0 } },
        suggestions: { created: 0, accepted: 0, rejected: 0, failed: 0, pending: 0 },
        usage: { calls: 0, inputTokens: 0, outputTokens: 0, estimatedCostUsd: 0 },
      },
    )
    expect(presented.tickets.backlogByStatus.map((b) => b.count)).toEqual([0, 0, 0, 0, 0])
  })
})
