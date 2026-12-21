import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { asOrganizationId, asUserId, type Actor, type TicketPriority } from '@beacon/domain'
import { createApplication, InMemoryEventBus, type AppEvent } from '@beacon/application'
import {
  FakeAi,
  FixedClock,
  SequentialIds,
  fakeAiProvider,
  fastPasswordHasher,
} from '@beacon/application/testing'
import { createTestDatabase } from '../testing'
import { DrizzleUnitOfWork } from '../unit-of-work'
import { memberships, organizations, users } from '../schema'
import type { Database } from '../database'

/**
 * PGlite contract tests for SLA policies and the scan's notification ledger: the real use
 * cases run against real SQL, so upserts, the composite keys and the cross-tenant scan are
 * exercised end to end.
 */
const ORG_A = asOrganizationId('7a2e0c10-0000-4000-8000-00000000000a')
const ORG_B = asOrganizationId('7a2e0c10-0000-4000-8000-00000000000b')
const OWNER_A: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000a1'),
  organizationId: ORG_A,
  role: 'owner',
}
const AGENT_A: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000a2'),
  organizationId: ORG_A,
  role: 'agent',
}
const AGENT_B: Actor = {
  userId: asUserId('7a2e0c10-0000-4000-8000-0000000000b1'),
  organizationId: ORG_B,
  role: 'agent',
}
const MIN = 60_000
const START = new Date('2026-01-01T09:00:00.000Z')

describe('SLA policies and notifications (PGlite contract)', { timeout: 60_000 }, () => {
  let db: Database
  let close: () => Promise<void>
  let clock: FixedClock
  let events: InMemoryEventBus
  let published: AppEvent[]

  /** A fresh application over the same database, as after a server restart. */
  const appFor = () =>
    createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock,
      ids: new SequentialIds(),
      events: {
        publish: (event) => {
          published.push(event)
          events.publish(event)
        },
      },
      passwords: fastPasswordHasher(),
      sessionTokens: {} as never,
      ai: fakeAiProvider(new FakeAi()),
    })

  beforeEach(async () => {
    ;({ db, close } = await createTestDatabase())
    clock = new FixedClock(START)
    events = new InMemoryEventBus()
    published = []
    for (const [id, name] of [
      [ORG_A, 'A'],
      [ORG_B, 'B'],
    ] as const) {
      await db.insert(organizations).values({ id, name, slug: `sla-${name.toLowerCase()}` })
    }
    for (const actor of [OWNER_A, AGENT_A, AGENT_B]) {
      const email = `${actor.userId}@test`
      await db
        .insert(users)
        .values({ id: actor.userId, email, name: email, passwordHash: 'x', createdAt: START })
      await db.insert(memberships).values({
        organizationId: actor.organizationId,
        userId: actor.userId,
        role: actor.role,
        createdAt: START,
      })
    }
  }, 60_000)
  afterEach(() => close())

  const table = (priority: TicketPriority, firstResponseMinutes: number) => ({
    priority,
    firstResponseMinutes,
    resolutionMinutes: 1440,
  })

  it('stores a full policy table per organization and replaces it on update', async () => {
    const app = appFor()
    await app.sla.updatePolicies.execute(OWNER_A, {
      policies: [table('low', 100), table('normal', 200), table('high', 300), table('urgent', 400)],
    })
    await app.sla.updatePolicies.execute(OWNER_A, {
      policies: [table('low', 100), table('normal', 210), table('high', 300), table('urgent', 400)],
    })

    const stored = await app.sla.getPolicies.execute(AGENT_A)
    expect(stored.find((p) => p.priority === 'normal')?.firstResponseMinutes).toBe(210)
    expect(stored).toHaveLength(4)
    expect(
      (await app.sla.getPolicies.execute(AGENT_B)).find((p) => p.priority === 'normal')
        ?.firstResponseMinutes,
    ).toBe(480)
  })

  it('emits each level once per ticket and target, even across an application restart', async () => {
    const app = appFor()
    const ticket = await app.tickets.create.execute(AGENT_A, {
      subject: 'Invoice is wrong',
      description: 'Charged twice.',
    })
    clock.advance(400 * MIN) // normal: first response at risk
    expect(await app.sla.scan.execute()).toBe(1)

    clock.advance(100 * MIN) // breached
    const restarted = appFor() // fresh instance, same database
    expect(await restarted.sla.scan.execute()).toBe(1)
    expect(await restarted.sla.scan.execute()).toBe(0)

    const levels = published
      .filter((e) => e.type === 'sla.at_risk' || e.type === 'sla.breached')
      .map((e) => [e.type, 'ticketId' in e ? e.ticketId : null])
    expect(levels).toEqual([
      ['sla.at_risk', ticket.id],
      ['sla.breached', ticket.id],
    ])
  })

  it('scans every organization but reports each event under its own tenant', async () => {
    const app = appFor()
    await app.tickets.create.execute(AGENT_A, { subject: 'Tenant A issue', description: 'a' })
    await app.tickets.create.execute(AGENT_B, { subject: 'Tenant B issue', description: 'b' })
    clock.advance(10_000 * MIN)

    await app.sla.scan.execute()
    const orgs = new Set(
      published.filter((e) => e.type === 'sla.breached').map((e) => e.organizationId),
    )
    expect(orgs).toEqual(new Set([ORG_A, ORG_B]))
  })

  it('uses stored policies when scanning, so a tighter policy triggers earlier', async () => {
    const app = appFor()
    await app.sla.updatePolicies.execute(OWNER_A, {
      policies: [table('low', 1440), table('normal', 30), table('high', 120), table('urgent', 30)],
    })
    await app.tickets.create.execute(AGENT_A, { subject: 'Tight target', description: 'x' })
    clock.advance(31 * MIN)
    // Only the 30 minute first response target is overdue at 31 minutes.
    expect(await app.sla.scan.execute()).toBe(1)
    expect(published.filter((e) => e.type === 'sla.breached')).toEqual([
      expect.objectContaining({ type: 'sla.breached', target: 'firstResponse' }),
    ])
  })
})
