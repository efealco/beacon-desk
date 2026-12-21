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

/** Analytics endpoint over the full stack: auth, role checks, the use case and the SQL. */
const byRole = (role: string) => {
  const persona = DEMO_PERSONAS.find((p) => p.role === role)
  if (!persona) throw new Error(`The demo workspace has no ${role}.`)
  return persona
}
const OWNER = byRole('owner')
const AGENT = byRole('agent')
const REQUESTER = byRole('requester')

interface Overview {
  range: { from: string; to: string; days: number }
  tickets: {
    created: number
    volumeByDay: { day: string; created: number }[]
    backlogByStatus: { status: string; count: number }[]
  }
  responseTimes: { firstResponse: { medianMinutes: number | null; sample: number } }
  sla: { firstResponse: { measured: number; rate: number | null } }
  ai: { suggestionsCreated: number; acceptanceRate: number | null; estimatedCostUsd: number }
}

describe('analytics HTTP API', () => {
  let api: ReturnType<typeof createApi>
  let close: () => Promise<void>

  beforeAll(async () => {
    const database = await createTestDatabase()
    close = database.close
    const passwords = fastPasswordHasher()
    await seedDemoData(database.db, { passwords, clock: systemClock })
    const events = new InMemoryEventBus()
    api = createApi({
      runtime: 'server',
      events,
      authRateLimit: unlimitedAuth,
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

  const headersFor = async (email: string) => {
    const res = await api.request('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: DEMO_PASSWORD }),
    })
    const body = (await res.json()) as { token: string }
    return { authorization: `Bearer ${body.token}` }
  }

  it('requires a session', async () => {
    const res = await api.request('/api/analytics/overview')
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toContain('application/problem+json')
  })

  it('refuses agents and requesters with a problem document', async () => {
    for (const persona of [AGENT, REQUESTER]) {
      const res = await api.request('/api/analytics/overview', {
        headers: await headersFor(persona.email),
      })
      expect(res.status).toBe(403)
      expect(res.headers.get('content-type')).toContain('application/problem+json')
      expect(((await res.json()) as { code: string }).code).toBe('permission.analytics:read')
    }
  })

  it('returns the default 30-day overview to an owner, with the seeded history', async () => {
    const res = await api.request('/api/analytics/overview', {
      headers: await headersFor(OWNER.email),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as Overview

    expect(body.range.days).toBe(30)
    expect(body.tickets.volumeByDay).toHaveLength(30)
    expect(body.tickets.backlogByStatus.map((b) => b.status)).toEqual([
      'new',
      'open',
      'pending',
      'resolved',
      'closed',
    ])
    // The demo history gives the dashboard real numbers to show.
    expect(body.tickets.created).toBeGreaterThan(0)
    expect(body.responseTimes.firstResponse.sample).toBeGreaterThan(0)
    expect(body.sla.firstResponse.measured).toBeGreaterThan(0)
    expect(body.sla.firstResponse.rate).toEqual(expect.any(Number))
    expect(body.ai.suggestionsCreated).toBeGreaterThan(0)
    expect(body.ai.estimatedCostUsd).toBeGreaterThan(0)
  })

  it('honours an explicit window and zero-fills its days', async () => {
    const res = await api.request('/api/analytics/overview?from=2001-01-01&to=2001-01-07', {
      headers: await headersFor(OWNER.email),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as Overview
    expect(body.range).toEqual({ from: '2001-01-01', to: '2001-01-07', days: 7 })
    expect(body.tickets.volumeByDay.map((d) => d.created)).toEqual([0, 0, 0, 0, 0, 0, 0])
    expect(body.responseTimes.firstResponse).toEqual({ medianMinutes: null, sample: 0 })
    expect(body.ai.acceptanceRate).toBeNull()
  })

  it('rejects an inverted window, an impossible date and a window over 180 days', async () => {
    const headers = await headersFor(OWNER.email)
    for (const query of [
      'from=2026-03-10&to=2026-03-01',
      'from=2026-02-30&to=2026-03-01',
      'from=2025-01-01&to=2026-03-01',
    ]) {
      const res = await api.request(`/api/analytics/overview?${query}`, { headers })
      expect(res.status).toBe(422)
      expect(res.headers.get('content-type')).toContain('application/problem+json')
    }
  })

  it('rejects a malformed date parameter before the use case runs', async () => {
    const res = await api.request('/api/analytics/overview?from=yesterday', {
      headers: await headersFor(OWNER.email),
    })
    expect(res.status).toBe(422)
    expect(((await res.json()) as { code: string }).code).toBe('request.invalid')
  })

  it('documents the endpoint in the OpenAPI document', async () => {
    const res = await api.request('/api/openapi.json')
    const doc = (await res.json()) as { paths: Record<string, { get?: { tags?: string[] } }> }
    expect(doc.paths['/api/analytics/overview']?.get?.tags).toEqual(['Analytics'])
  })
})
