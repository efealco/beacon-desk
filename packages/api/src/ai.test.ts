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

/** AI endpoints over the full stack. The model is a FakeAi: these tests never call Claude. */
const [ADA, SAM, RILEY] = [DEMO_PERSONAS[0], DEMO_PERSONAS[1], DEMO_PERSONAS[3]]
const DEMO_TICKET = '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a001001'

describe('AI HTTP API', () => {
  let api: ReturnType<typeof createApi>
  let close: () => Promise<void>
  const ai = new FakeAi()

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
        ai: fakeAiProvider(ai),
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
    return { authorization: `Bearer ${body.token}`, 'content-type': 'application/json' }
  }
  const post = (path: string, headers: Record<string, string>, body?: unknown) =>
    api.request(`/api${path}`, {
      method: 'POST',
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })

  it('requires a session', async () => {
    const res = await api.request(`/api/ai/tickets/${DEMO_TICKET}/triage`, { method: 'POST' })
    expect(res.status).toBe(401)
  })

  it('does not let requesters triage', async () => {
    const res = await post(`/ai/tickets/${DEMO_TICKET}/triage`, await headersFor(RILEY.email))
    expect(res.status).toBe(403)
  })

  it('triages a ticket for staff, lists it, and accepts it through the tickets use case', async () => {
    const agent = await headersFor(SAM.email)
    const created = await post(`/ai/tickets/${DEMO_TICKET}/triage`, agent)
    expect(created.status).toBe(201)
    const suggestion = (await created.json()) as {
      id: string
      status: string
      kind: string
      payload: { suggestedPriority: string; category: string }
      createdAt: string
    }
    expect(suggestion).toMatchObject({ kind: 'triage', status: 'pending' })
    expect(suggestion.payload.category).toBe('billing')
    expect(() => new Date(suggestion.createdAt).toISOString()).not.toThrow()

    const list = await api.request(`/api/ai/tickets/${DEMO_TICKET}/suggestions`, { headers: agent })
    expect(((await list.json()) as { items: unknown[] }).items.length).toBeGreaterThan(0)

    const accepted = await post(`/ai/suggestions/${suggestion.id}/accept`, agent, {})
    expect(accepted.status).toBe(200)
    const ticket = (await (
      await api.request(`/api/tickets/${DEMO_TICKET}`, { headers: agent })
    ).json()) as { priority: string }
    expect(ticket.priority).toBe(suggestion.payload.suggestedPriority)
  })

  it('drafts a reply and posts the edited body on accept', async () => {
    const agent = await headersFor(ADA.email)
    const drafted = await post(`/ai/tickets/${DEMO_TICKET}/draft`, agent)
    expect(drafted.status).toBe(201)
    const draft = (await drafted.json()) as { id: string; kind: string }
    expect(draft.kind).toBe('reply')

    const accepted = await post(`/ai/suggestions/${draft.id}/accept`, agent, {
      body: 'We are checking the checkout error now.',
    })
    expect(accepted.status).toBe(200)
    const messages = (await (
      await api.request(`/api/tickets/${DEMO_TICKET}/messages`, { headers: agent })
    ).json()) as { items: { body: string; visibility: string }[] }
    expect(messages.items.at(-1)).toMatchObject({
      body: 'We are checking the checkout error now.',
      visibility: 'public',
    })
  })

  it('validates the accept body and refuses a second decision', async () => {
    const agent = await headersFor(SAM.email)
    const created = (await (await post(`/ai/tickets/${DEMO_TICKET}/triage`, agent)).json()) as {
      id: string
    }

    const invalid = await post(`/ai/suggestions/${created.id}/accept`, agent, { body: 42 })
    expect(invalid.status).toBe(422)

    expect((await post(`/ai/suggestions/${created.id}/reject`, agent)).status).toBe(200)
    const again = await post(`/ai/suggestions/${created.id}/accept`, agent, {})
    expect(again.status).toBe(409)
    expect(again.headers.get('content-type')).toContain('application/problem+json')
  })

  it('answers 503 with a stable code when the provider is rate limited', async () => {
    const agent = await headersFor(SAM.email)
    ai.failure = 'rate_limited'
    try {
      const res = await post(`/ai/tickets/${DEMO_TICKET}/triage`, agent)
      expect(res.status).toBe(503)
      expect(await res.json()).toMatchObject({ code: 'ai.rate_limited', status: 503 })
    } finally {
      ai.failure = null
    }
  })

  it('shows usage to owners and admins only, and reports the active provider', async () => {
    expect(
      (await api.request('/api/ai/usage', { headers: await headersFor(SAM.email) })).status,
    ).toBe(403)
    const owner = await api.request('/api/ai/usage', { headers: await headersFor(ADA.email) })
    expect(owner.status).toBe(200)
    expect(await owner.json()).toMatchObject({
      calls: expect.any(Number),
      byKind: expect.any(Object),
    })

    const status = await api.request('/api/ai/status', { headers: await headersFor(SAM.email) })
    expect(await status.json()).toEqual({ provider: 'demo', model: 'fake-model' })
  })
})
