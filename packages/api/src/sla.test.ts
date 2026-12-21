import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  systemClock,
  webCryptoSessionTokens,
} from '@beacon/application'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { DEMO_PASSWORD, DEMO_PERSONAS, DrizzleUnitOfWork, seedDemoData } from '@beacon/db'
import { createTestDatabase } from '@beacon/db/testing'
import { createApi } from './create-api'
import { unlimitedAuth } from './testing/unlimited-auth'

/** SLA endpoints over the full stack: routing, role checks, use cases and SQL. */
const byRole = (role: string) => {
  const persona = DEMO_PERSONAS.find((p) => p.role === role)
  if (!persona) throw new Error(`The demo workspace has no ${role}.`)
  return persona
}
const OWNER = byRole('owner')
const AGENT = byRole('agent')
const REQUESTER = byRole('requester')

const STATES = ['on_track', 'at_risk', 'breached', 'met', 'paused']

const FULL_TABLE = [
  { priority: 'low', firstResponseMinutes: 600, resolutionMinutes: 9000 },
  { priority: 'normal', firstResponseMinutes: 300, resolutionMinutes: 4000 },
  { priority: 'high', firstResponseMinutes: 60, resolutionMinutes: 1000 },
  { priority: 'urgent', firstResponseMinutes: 15, resolutionMinutes: 120 },
]

describe('SLA HTTP API', () => {
  let api: ReturnType<typeof createApi>
  let close: () => Promise<void>

  beforeAll(async () => {
    const database = await createTestDatabase()
    close = database.close
    const passwords = fastPasswordHasher()
    await seedDemoData(database.db, { passwords, clock: systemClock })
    const events = new InMemoryEventBus()
    api = createApi({
      authRateLimit: unlimitedAuth,
      runtime: 'server',
      events,
      application: createApplication({
        uow: new DrizzleUnitOfWork(database.db),
        clock: systemClock,
        ids: randomIdGenerator,
        events,
        passwords,
        sessionTokens: webCryptoSessionTokens,
        ai: fakeAiProvider(new FakeAi()),
      }),
    })
  }, 60_000)
  afterAll(() => close())

  const authFor = async (email: string) => {
    const res = await api.request('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: DEMO_PASSWORD }),
    })
    const body = (await res.json()) as { token: string }
    return { authorization: `Bearer ${body.token}`, 'content-type': 'application/json' }
  }

  it('requires a session', async () => {
    const res = await api.request('/api/sla/policies')
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toContain('application/problem+json')
  })

  it('lets staff read the policy table, and hides it from requesters', async () => {
    const agent = await api.request('/api/sla/policies', { headers: await authFor(AGENT.email) })
    expect(agent.status).toBe(200)
    const body = (await agent.json()) as { items: { priority: string }[] }
    expect(body.items.map((p) => p.priority)).toEqual(['low', 'normal', 'high', 'urgent'])

    const requester = await api.request('/api/sla/policies', {
      headers: await authFor(REQUESTER.email),
    })
    expect(requester.status).toBe(403)
  })

  it('exposes the SLA state on ticket responses', async () => {
    const res = await api.request('/api/tickets', { headers: await authFor(AGENT.email) })
    const body = (await res.json()) as {
      items: { sla: { firstResponse: { state: string }; resolution: { state: string } } }[]
    }
    expect(body.items.length).toBeGreaterThan(0)
    for (const ticket of body.items) {
      expect(STATES).toContain(ticket.sla.firstResponse.state)
      expect(STATES).toContain(ticket.sla.resolution.state)
    }
  })

  it('lets an owner replace the table, and the change persists', async () => {
    const res = await api.request('/api/sla/policies', {
      method: 'PUT',
      headers: await authFor(OWNER.email),
      body: JSON.stringify({ policies: FULL_TABLE }),
    })
    expect(res.status).toBe(200)

    const read = await api.request('/api/sla/policies', { headers: await authFor(AGENT.email) })
    const body = (await read.json()) as {
      items: { priority: string; firstResponseMinutes: number }[]
    }
    expect(body.items.find((p) => p.priority === 'urgent')?.firstResponseMinutes).toBe(15)
  })

  it('forbids agents from editing the policies', async () => {
    const res = await api.request('/api/sla/policies', {
      method: 'PUT',
      headers: await authFor(AGENT.email),
      body: JSON.stringify({ policies: FULL_TABLE }),
    })
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toContain('application/problem+json')
  })

  it('returns problem details for invalid or incomplete tables', async () => {
    const partial = await api.request('/api/sla/policies', {
      method: 'PUT',
      headers: await authFor(OWNER.email),
      body: JSON.stringify({ policies: FULL_TABLE.slice(1) }),
    })
    expect(partial.status).toBe(422)

    const inverted = await api.request('/api/sla/policies', {
      method: 'PUT',
      headers: await authFor(OWNER.email),
      body: JSON.stringify({
        policies: FULL_TABLE.map((p) => ({ ...p, firstResponseMinutes: 9999 })),
      }),
    })
    expect(inverted.status).toBe(422)
    const problem = (await inverted.json()) as { code: string }
    expect(problem.code).toBe('sla.invalid_target')
  })
})
