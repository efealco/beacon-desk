import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  asOrganizationId,
  asTicketId,
  asUserId,
  openTicket,
  type Actor,
  type OrganizationId,
  type Ticket,
} from '@beacon/domain'
import {
  createApplication,
  InMemoryEventBus,
  type Application,
  type AnalyticsOverview,
} from '@beacon/application'
import {
  FakeAi,
  FixedClock,
  SequentialIds,
  createTestContext,
  fakeAiProvider,
  fastPasswordHasher,
} from '@beacon/application/testing'
import { createTestDatabase } from '../testing'
import { mulberry32, toRow } from '../testing/analytics-fixtures'
import { DrizzleUnitOfWork } from '../unit-of-work'
import { aiSuggestions, aiUsage, memberships, organizations, tickets, users } from '../schema'
import type { Database } from '../database'

/**
 * PGlite contract tests for the analytics SQL. The use case runs on real SQL, and the same
 * fixtures run through the in-memory reader, so the two implementations must agree.
 */
const ORG_A = asOrganizationId('7a2e0c10-0000-4000-8000-00000000000a')
const ORG_B = asOrganizationId('7a2e0c10-0000-4000-8000-00000000000b')
const OWNER_A: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000a1'),
  organizationId: ORG_A,
  role: 'owner',
}
const OWNER_B: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000b1'),
  organizationId: ORG_B,
  role: 'owner',
}
const REQUESTER = asUserId('7a2e0c10-0000-4000-8000-0000000000c1')
const MIN = 60_000
/** Fixed "now" used by the database clock: 2026-03-15 12:00 UTC. */
const NOW = new Date('2026-03-15T12:00:00.000Z')
const ticketId = (n: number) => asTicketId(`7a2e0c10-0000-4000-8000-${String(n).padStart(12, '0')}`)
const at = (base: Date, minutes: number) => new Date(base.getTime() + minutes * MIN)

describe('analytics (PGlite contract)', { timeout: 60_000 }, () => {
  let db: Database
  let close: () => Promise<void>

  beforeEach(async () => {
    ;({ db, close } = await createTestDatabase())
    await db.insert(organizations).values([
      { id: ORG_A, name: 'A', slug: 'analytics-a' },
      { id: ORG_B, name: 'B', slug: 'analytics-b' },
    ])
    await db.insert(users).values([
      { id: OWNER_A.userId, email: 'a@test', name: 'A', passwordHash: 'x', createdAt: NOW },
      { id: OWNER_B.userId, email: 'b@test', name: 'B', passwordHash: 'x', createdAt: NOW },
      { id: REQUESTER, email: 'r@test', name: 'R', passwordHash: 'x', createdAt: NOW },
    ])
    await db.insert(memberships).values([
      { organizationId: ORG_A, userId: OWNER_A.userId, role: 'owner', createdAt: NOW },
      { organizationId: ORG_B, userId: OWNER_B.userId, role: 'owner', createdAt: NOW },
    ])
  }, 60_000)
  afterEach(() => close())

  const appFor = (clock = new FixedClock(NOW)): Application =>
    createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock,
      ids: new SequentialIds(),
      events: new InMemoryEventBus(),
      passwords: fastPasswordHasher(),
      sessionTokens: {} as never,
      ai: fakeAiProvider(new FakeAi()),
    })

  /** Builds a ticket and returns the row shape the table expects. */
  const row = (
    id: number,
    organization: OrganizationId,
    createdAt: Date,
    extra: Partial<Pick<Ticket, 'priority' | 'status' | 'firstResponseAt' | 'resolvedAt'>> = {},
  ): Ticket => ({
    ...openTicket(
      {
        id: ticketId(id),
        organizationId: organization,
        requesterId: REQUESTER,
        subject: `Ticket ${id}`,
        description: 'Something is wrong.',
        priority: extra.priority,
      },
      createdAt,
    ),
    status: 'open',
    ...extra,
  })

  it('computes exact medians, daily volume and SLA outcomes from hand-built tickets', async () => {
    const dayA = new Date('2026-03-10T10:00:00.000Z')
    const dayB = new Date('2026-03-09T00:00:00.000Z')
    await db.insert(tickets).values(
      [
        // Normal policy: 480 min first response, 4320 min resolution.
        row(1, ORG_A, dayA, {
          status: 'resolved',
          firstResponseAt: at(dayA, 60),
          resolvedAt: at(dayA, 120),
        }),
        row(2, ORG_A, dayA, { status: 'open', firstResponseAt: at(dayA, 600) }),
        row(3, ORG_A, dayB, { status: 'resolved', resolvedAt: at(dayB, 5000) }),
      ].map(toRow),
    )

    const overview = await appFor().analytics.getOverview.execute(OWNER_A, {
      from: '2026-03-09',
      to: '2026-03-10',
    })

    expect(overview.tickets.volumeByDay).toEqual([
      { day: '2026-03-09', created: 1 },
      { day: '2026-03-10', created: 2 },
    ])
    expect(overview.responseTimes.firstResponse).toEqual({ medianMinutes: 330, sample: 2 })
    expect(overview.responseTimes.resolution).toEqual({ medianMinutes: 2560, sample: 2 })
    expect(overview.sla.firstResponse).toMatchObject({ met: 1, breached: 1, rate: 0.5 })
    // Ticket 2 is still open 5 days after creation, past its 3-day target, so it is breached.
    expect(overview.sla.resolution).toMatchObject({ met: 1, breached: 2, rate: 1 / 3 })
    expect(overview.tickets.backlogByStatus).toEqual([
      { status: 'new', count: 0 },
      { status: 'open', count: 1 },
      { status: 'pending', count: 0 },
      { status: 'resolved', count: 2 },
      { status: 'closed', count: 0 },
    ])
  })

  it('zero-fills empty days and leaves medians null when nothing was measured', async () => {
    const overview = await appFor().analytics.getOverview.execute(OWNER_A, {
      from: '2026-03-01',
      to: '2026-03-03',
    })
    expect(overview.tickets.volumeByDay).toEqual([
      { day: '2026-03-01', created: 0 },
      { day: '2026-03-02', created: 0 },
      { day: '2026-03-03', created: 0 },
    ])
    expect(overview.responseTimes.firstResponse).toEqual({ medianMinutes: null, sample: 0 })
    expect(overview.sla.resolution).toMatchObject({ measured: 0, rate: null })
  })

  it('counts a day by its UTC date, including the last minute of the day', async () => {
    await db
      .insert(tickets)
      .values([
        toRow(row(10, ORG_A, new Date('2026-03-12T23:59:59.999Z'))),
        toRow(row(11, ORG_A, new Date('2026-03-13T00:00:00.000Z'))),
      ])
    const overview = await appFor().analytics.getOverview.execute(OWNER_A, {
      from: '2026-03-12',
      to: '2026-03-13',
    })
    expect(overview.tickets.volumeByDay.map((d) => d.created)).toEqual([1, 1])
  })

  it('isolates tenants in every aggregate', async () => {
    await db.insert(tickets).values([
      toRow(
        row(20, ORG_B, new Date('2026-03-14T10:00:00.000Z'), {
          status: 'resolved',
          firstResponseAt: new Date('2026-03-14T10:05:00.000Z'),
        }),
      ),
    ])
    const overview = await appFor().analytics.getOverview.execute(OWNER_A, {
      from: '2026-03-14',
      to: '2026-03-14',
    })
    expect(overview.tickets.created).toBe(0)
    expect(overview.responseTimes.firstResponse.sample).toBe(0)
    expect(overview.tickets.backlogByStatus.every((b) => b.count === 0)).toBe(true)
  })

  it('reports AI decisions, acceptance rate and spend for the window only', async () => {
    const inWindow = new Date('2026-03-14T09:00:00.000Z')
    await db.insert(tickets).values(toRow(row(30, ORG_A, inWindow)))
    await db.insert(aiSuggestions).values(
      (['accepted', 'accepted', 'rejected', 'failed', 'pending'] as const).map((status, i) => ({
        id: `7a2e0c10-0000-4000-8000-${String(300 + i).padStart(12, '0')}`,
        organizationId: ORG_A,
        ticketId: ticketId(30),
        kind: 'triage' as const,
        status,
        provider: 'demo' as const,
        payload: {
          category: 'other' as const,
          suggestedPriority: 'normal' as const,
          sentiment: 'neutral' as const,
          summary: 's',
        },
        createdAt: inWindow,
        decidedAt: status === 'accepted' || status === 'rejected' ? inWindow : null,
        decidedBy: null,
      })),
    )
    await db.insert(aiUsage).values([
      {
        organizationId: ORG_A,
        kind: 'triage',
        provider: 'claude',
        model: 'model',
        inputTokens: 1000,
        outputTokens: 200,
        latencyMs: 10,
        estimatedCostUsd: 0.008,
        createdAt: inWindow,
      },
      {
        organizationId: ORG_A,
        kind: 'reply',
        provider: 'claude',
        model: 'model',
        inputTokens: 500,
        outputTokens: 100,
        latencyMs: 10,
        estimatedCostUsd: 0.004,
        createdAt: new Date('2025-11-01T00:00:00.000Z'),
      },
    ])

    const overview: AnalyticsOverview = await appFor().analytics.getOverview.execute(OWNER_A, {
      from: '2026-03-14',
      to: '2026-03-14',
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

  it('matches the in-memory reader on a generated history, SLA outcomes included', async () => {
    const random = mulberry32(20260315)
    const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T
    const generated: Ticket[] = []
    for (let n = 1; n <= 120; n += 1) {
      const createdAt = at(NOW, -Math.floor(random() * 40 * 24 * 60))
      const priority = pick(['low', 'normal', 'high', 'urgent'] as const)
      const replied = random() < 0.7
      const resolved = random() < 0.5
      const firstResponseAt = replied ? at(createdAt, Math.floor(random() * 9000)) : null
      const resolvedAt = resolved ? at(createdAt, Math.floor(random() * 12000)) : null
      const notFuture = (when: Date | null) =>
        when && when.getTime() <= NOW.getTime() ? when : null
      generated.push(
        row(1000 + n, ORG_A, createdAt, {
          priority,
          status: resolved
            ? pick(['resolved', 'closed'] as const)
            : pick(['new', 'open', 'pending'] as const),
          firstResponseAt: notFuture(firstResponseAt),
          resolvedAt: notFuture(resolvedAt),
        }),
      )
    }
    await db.insert(tickets).values(generated.map(toRow))

    const sql = await appFor().analytics.getOverview.execute(OWNER_A, {
      from: '2026-02-20',
      to: '2026-03-15',
    })

    const memory = createTestContext()
    memory.deps.clock.advance(NOW.getTime() - memory.deps.clock.now().getTime())
    memory.deps.uow.tables.tickets = new Map(generated.map((t) => [t.id, t]))
    const expected = await memory.app.analytics.getOverview.execute(OWNER_A, {
      from: '2026-02-20',
      to: '2026-03-15',
    })
    // Guard against a vacuous match: the generated history must produce measured outcomes.
    expect(sql.sla.firstResponse.measured).toBeGreaterThan(20)
    expect(sql.sla.resolution.measured).toBeGreaterThan(20)
    expect(sql.sla).toEqual(expected.sla)
    expect(sql.tickets).toEqual(expected.tickets)
    expect(sql.responseTimes.firstResponse.sample).toBe(expected.responseTimes.firstResponse.sample)
    expect(sql.responseTimes.firstResponse.medianMinutes).toBeCloseTo(
      expected.responseTimes.firstResponse.medianMinutes ?? Number.NaN,
      6,
    )
    expect(sql.responseTimes.resolution.medianMinutes).toBeCloseTo(
      expected.responseTimes.resolution.medianMinutes ?? Number.NaN,
      6,
    )
  })

  it('runs the same query for the other tenant without seeing this tenant rows', async () => {
    await db.insert(tickets).values(toRow(row(40, ORG_A, new Date('2026-03-14T09:00:00.000Z'))))
    const overview = await appFor().analytics.getOverview.execute(OWNER_B, {
      from: '2026-03-14',
      to: '2026-03-14',
    })
    expect(overview.tickets.created).toBe(0)
  })
})
