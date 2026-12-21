import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { asOrganizationId, asSessionId, asUserId, type Actor } from '@beacon/domain'
import { createApplication } from '@beacon/application'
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

/** PGlite contract for the audit trail: real SQL for insert, tenant scope, filters and keyset paging. */
const ORG_A = asOrganizationId('5b1e0c10-0000-4000-8000-00000000000a')
const ORG_B = asOrganizationId('5b1e0c10-0000-4000-8000-00000000000b')
const ADMIN_A: Actor = {
  userId: asUserId('5b1e0c10-0000-4000-8000-0000000000a1'),
  organizationId: ORG_A,
  role: 'admin',
}
const AGENT_A: Actor = {
  userId: asUserId('5b1e0c10-0000-4000-8000-0000000000a2'),
  organizationId: ORG_A,
  role: 'agent',
}
const START = new Date('2026-01-01T09:00:00.000Z')

describe('audit events (PGlite contract)', { timeout: 60_000 }, () => {
  let db: Database
  let close: () => Promise<void>
  let clock: FixedClock

  const app = () =>
    createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock,
      ids: new SequentialIds(),
      events: { publish: () => {} },
      passwords: fastPasswordHasher(),
      sessionTokens: {} as never,
      ai: fakeAiProvider(new FakeAi()),
    })

  beforeEach(async () => {
    ;({ db, close } = await createTestDatabase())
    clock = new FixedClock(START)
    for (const [id, slug] of [
      [ORG_A, 'audit-a'],
      [ORG_B, 'audit-b'],
    ] as const) {
      await db.insert(organizations).values({ id, name: slug, slug })
    }
    for (const actor of [ADMIN_A, AGENT_A]) {
      await db.insert(users).values({
        id: actor.userId,
        email: `${actor.userId}@test`,
        name: 'x',
        passwordHash: 'x',
        createdAt: START,
      })
      await db.insert(memberships).values({
        organizationId: actor.organizationId,
        userId: actor.userId,
        role: actor.role,
        createdAt: START,
      })
    }
  }, 60_000)
  afterEach(() => close())

  it('stores rows, pages by (occurredAt, id) and keeps tenants apart', async () => {
    const a = app()
    for (let i = 0; i < 3; i++) {
      await a.audit.record.execute({
        type: 'member.removed',
        organizationId: ORG_A,
        actorId: ADMIN_A.userId,
        userId: AGENT_A.userId,
        occurredAt: new Date(START.getTime() + i * 1000),
      })
    }
    await a.audit.record.execute({
      type: 'auth.signed_in',
      organizationId: ORG_B,
      actorId: null,
      userId: AGENT_A.userId,
      sessionId: asSessionId('5b1e0c10-0000-4000-8000-0000000000e1'),
      occurredAt: START,
    })

    const first = await a.audit.list.execute(ADMIN_A, { limit: 2 })
    expect(first.items.map((e) => e.occurredAt.getTime())).toEqual([
      START.getTime() + 2000,
      START.getTime() + 1000,
    ])
    const second = await a.audit.list.execute(ADMIN_A, {
      limit: 2,
      cursor: first.nextCursor ?? undefined,
    })
    expect(second.items).toHaveLength(1)
    expect(second.nextCursor).toBeNull()

    const byAction = await a.audit.list.execute(ADMIN_A, { action: 'auth.signed_in' })
    expect(byAction.items).toHaveLength(0)
    const byActor = await a.audit.list.execute(ADMIN_A, { actorId: ADMIN_A.userId })
    expect(byActor.items).toHaveLength(3)
  })
})
