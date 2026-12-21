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

/**
 * HTTP-level tests through `api.request()`: real routing, validation, auth, use cases
 * and SQL, with no network. This is the pattern for every new endpoint.
 */
describe('HTTP API', () => {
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
  })
  afterAll(() => close())

  const signIn = async (email: string) => {
    const res = await api.request('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: DEMO_PASSWORD }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { token: string }
    return { authorization: `Bearer ${body.token}` }
  }

  it('serves health and the OpenAPI document', async () => {
    expect(await (await api.request('/api/health')).json()).toMatchObject({
      status: 'ok',
      runtime: 'server',
    })
    const doc = (await (await api.request('/api/openapi.json')).json()) as {
      paths: Record<string, unknown>
    }
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining(['/api/tickets', '/api/auth/sign-in']),
    )
  })

  it('rejects anonymous requests with problem+json', async () => {
    const res = await api.request('/api/tickets')
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toContain('application/problem+json')
    expect(await res.json()).toMatchObject({ status: 401, code: 'auth.unauthenticated' })
  })

  it('creates and lists tickets as an agent', async () => {
    const headers = {
      ...(await signIn(DEMO_PERSONAS[1].email)),
      'content-type': 'application/json',
    }

    const created = await api.request('/api/tickets', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        subject: 'API created ticket',
        description: 'From the test',
        priority: 'high',
      }),
    })
    expect(created.status).toBe(201)
    const ticket = (await created.json()) as { id: string; priority: string }
    expect(ticket.priority).toBe('high')

    const list = (await (await api.request('/api/tickets?limit=2', { headers })).json()) as {
      items: { id: string }[]
      nextCursor: string | null
    }
    expect(list.items[0]?.id).toBe(ticket.id)
    expect(list.nextCursor).toEqual(expect.any(String))
  })

  it('returns 422 with issues for an invalid body', async () => {
    const headers = {
      ...(await signIn(DEMO_PERSONAS[1].email)),
      'content-type': 'application/json',
    }
    const res = await api.request('/api/tickets', {
      method: 'POST',
      headers,
      body: JSON.stringify({ subject: 'x' }),
    })
    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ code: 'request.invalid' })
  })

  it('revokes the session on sign-out', async () => {
    const headers = await signIn(DEMO_PERSONAS[3].email)
    expect((await api.request('/api/auth/me', { headers })).status).toBe(200)
    expect((await api.request('/api/auth/sign-out', { method: 'POST', headers })).status).toBe(204)
    expect((await api.request('/api/auth/me', { headers })).status).toBe(401)
  })
})
