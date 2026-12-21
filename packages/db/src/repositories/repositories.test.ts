import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  systemClock,
  randomIdGenerator,
  webCryptoSessionTokens,
} from '@beacon/application'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { createTestDatabase } from '../testing'
import { DrizzleUnitOfWork } from '../unit-of-work'
import { DEMO_PASSWORD, DEMO_PERSONAS, DEMO_TICKETS } from '../seed/demo-data'
import { HISTORY_TICKET_COUNT } from '../seed/demo-history'
import { seedDemoData } from '../seed/seed-demo'
import type { Database } from '../database'

/**
 * Runs the real use cases against real SQL. This is the contract test between the
 * application ports and the Drizzle adapters.
 */
describe('drizzle adapters (PGlite)', () => {
  let db: Database
  let close: () => Promise<void>

  beforeEach(async () => {
    ;({ db, close } = await createTestDatabase())
  })
  afterEach(() => close())

  const app = () =>
    createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock: systemClock,
      ids: randomIdGenerator,
      events: new InMemoryEventBus(),
      passwords: fastPasswordHasher(),
      sessionTokens: webCryptoSessionTokens,
      ai: fakeAiProvider(new FakeAi()),
    })

  it('seeds once, then signs in and lists tickets with keyset pagination', async () => {
    const passwords = fastPasswordHasher()
    expect(await seedDemoData(db, { passwords, clock: systemClock })).toBe(true)
    expect(await seedDemoData(db, { passwords, clock: systemClock })).toBe(false)

    const agent = DEMO_PERSONAS[1]
    const { actor } = await app().identity.signIn.execute({
      email: agent.email,
      password: DEMO_PASSWORD,
    })

    // Walk every page: the demo history makes the list longer than two pages.
    const ids: string[] = []
    let cursor: string | null = null
    do {
      const page = await app().tickets.list.execute(actor, {
        limit: 7,
        ...(cursor ? { cursor } : {}),
      })
      ids.push(...page.items.map((t) => t.id))
      cursor = page.nextCursor
    } while (cursor)

    expect(ids).toHaveLength(DEMO_TICKETS.length + HISTORY_TICKET_COUNT)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('rolls back the whole unit of work on failure', async () => {
    const uow = new DrizzleUnitOfWork(db)
    const now = new Date()
    await expect(
      uow.run(async (repos) => {
        await repos.organizations.insert({
          id: '6f1d7f1a-0000-4000-8000-000000000001' as never,
          name: 'X',
          slug: 'x',
          createdAt: now,
        })
        throw new Error('boom')
      }),
    ).rejects.toThrow('boom')

    const found = await uow.run((repos) =>
      repos.organizations.findById('6f1d7f1a-0000-4000-8000-000000000001' as never),
    )
    expect(found).toBeNull()
  })
})
