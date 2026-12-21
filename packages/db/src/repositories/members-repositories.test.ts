import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  systemClock,
  webCryptoSessionTokens,
} from '@beacon/application'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { createTestDatabase } from '../testing'
import { DrizzleUnitOfWork } from '../unit-of-work'
import { DEMO_PASSWORD, DEMO_PERSONAS } from '../seed/demo-data'
import { seedDemoData } from '../seed/seed-demo'
import type { Database } from '../database'

/**
 * Contract test for the membership and sign-up SQL: the real use cases against PGlite.
 */
describe('members and sign-up adapters (PGlite)', () => {
  let db: Database
  let close: () => Promise<void>

  // One migrated database for the file: PGlite start-up is slow when suites run in parallel.
  beforeAll(async () => {
    ;({ db, close } = await createTestDatabase())
  }, 60_000)
  afterAll(() => close())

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

  it('signs up a workspace, then manages its members with real SQL', async () => {
    const owner = await app().identity.signUp.execute({
      name: 'Ada Park',
      email: 'ada@acme.example',
      password: 'correct horse battery',
      organizationName: 'Acme Co',
    })
    expect(owner.organization.slug).toBe('acme-co')

    const added = await app().members.add.execute(owner.actor, {
      name: 'Sam Rivera',
      email: 'sam@acme.example',
      role: 'agent',
      initialPassword: 'agent-password-1',
    })
    expect(added.role).toBe('agent')

    const list = await app().members.list.execute(owner.actor)
    expect(list.map((m) => [m.user.name, m.role])).toEqual([
      ['Ada Park', 'owner'],
      ['Sam Rivera', 'agent'],
    ])

    await app().members.changeRole.execute(owner.actor, {
      userId: added.user.id,
      role: 'admin',
    })
    const promoted = await app().members.list.execute(owner.actor)
    expect(promoted[1]?.role).toBe('admin')
  })

  it('revokes a removed member session and keeps tenants apart', async () => {
    const passwords = fastPasswordHasher()
    await seedDemoData(db, { passwords, clock: systemClock })
    const ada = DEMO_PERSONAS[0]
    const sam = DEMO_PERSONAS[1]
    const { actor: adaActor } = await app().identity.signIn.execute({
      email: ada.email,
      password: DEMO_PASSWORD,
    })
    const samSession = await app().identity.signIn.execute({
      email: sam.email,
      password: DEMO_PASSWORD,
    })

    await app().members.remove.execute(adaActor, { userId: samSession.actor.userId })

    await expect(app().identity.authenticate.execute(samSession.token)).rejects.toMatchObject({
      kind: 'unauthenticated',
    })
    const remaining = await app().members.list.execute(adaActor)
    expect(remaining.map((m) => m.user.email)).not.toContain(sam.email)

    const other = await app().identity.signUp.execute({
      name: 'Grace Hopper',
      email: 'grace@other.example',
      password: 'correct horse battery',
      organizationName: 'Other Labs',
    })
    const otherMembers = await app().members.list.execute(other.actor)
    expect(otherMembers.map((m) => m.user.email)).toEqual(['grace@other.example'])
  })
})
