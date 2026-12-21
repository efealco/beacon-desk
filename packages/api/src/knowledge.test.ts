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

/** Knowledge base endpoints over the full stack: routing, auth, use cases and SQL. */
const DRAFT_ID = '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002009'
const PUBLISHED_ID = '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002003'
const [ADA, SAM, RILEY] = [DEMO_PERSONAS[0], DEMO_PERSONAS[1], DEMO_PERSONAS[3]]

describe('knowledge HTTP API', () => {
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

  const json = (value: unknown) => JSON.stringify(value)

  it('requires a session', async () => {
    const res = await api.request('/api/knowledge/articles')
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toContain('application/problem+json')
  })

  it('documents the endpoints in the OpenAPI document', async () => {
    const doc = (await (await api.request('/api/openapi.json')).json()) as {
      paths: Record<string, unknown>
    }
    expect(Object.keys(doc.paths)).toEqual(
      expect.arrayContaining(['/api/knowledge/articles', '/api/knowledge/articles/{id}']),
    )
  })

  it('lets requesters search published articles with highlighted snippets', async () => {
    const headers = await authFor(RILEY.email)
    const res = await api.request('/api/knowledge/articles?q=refunds', { headers })

    expect(res.status).toBe(200)
    const body = (await res.json()) as {
      items: { id: string; status: string; snippet: string; rank: number }[]
      nextCursor: string | null
    }
    expect(body.nextCursor).toBeNull()
    expect(body.items.map((item) => item.id)).toContain(PUBLISHED_ID)
    expect(body.items.every((item) => item.status === 'published')).toBe(true)
    expect(body.items[0]?.snippet).toContain('<mark>')
    expect(body.items[0]?.rank).toEqual(expect.any(Number))
  })

  it('hides drafts from requesters in lists and by id', async () => {
    const headers = await authFor(RILEY.email)
    const list = (await (
      await api.request('/api/knowledge/articles?limit=100', { headers })
    ).json()) as {
      items: { id: string }[]
    }
    expect(list.items.map((item) => item.id)).not.toContain(DRAFT_ID)

    const single = await api.request(`/api/knowledge/articles/${DRAFT_ID}`, { headers })
    expect(single.status).toBe(404)
    expect(await single.json()).toMatchObject({ code: 'article.not_found' })
  })

  it('lets staff read the draft and filter by status', async () => {
    const headers = await authFor(SAM.email)
    const res = await api.request(`/api/knowledge/articles/${DRAFT_ID}`, { headers })
    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ status: 'draft', publishedAt: null })

    const drafts = (await (
      await api.request('/api/knowledge/articles?status=draft', { headers })
    ).json()) as {
      items: { status: string }[]
    }
    expect(drafts.items.length).toBeGreaterThan(0)
    expect(drafts.items.every((item) => item.status === 'draft')).toBe(true)
  })

  it('forbids agents from creating articles', async () => {
    const res = await api.request('/api/knowledge/articles', {
      method: 'POST',
      headers: await authFor(SAM.email),
      body: json({ title: 'Agent article', body: 'Nope.' }),
    })
    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ code: 'permission.knowledge:manage' })
  })

  it('rejects an invalid body with 422 request.invalid', async () => {
    const res = await api.request('/api/knowledge/articles', {
      method: 'POST',
      headers: await authFor(ADA.email),
      body: json({ title: 'x', body: '' }),
    })
    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ code: 'request.invalid' })
  })

  it('rejects a tag that is not a slug with 422 knowledge.invalid_tag', async () => {
    const res = await api.request('/api/knowledge/articles', {
      method: 'POST',
      headers: await authFor(ADA.email),
      body: json({ title: 'Tagged article', body: 'Body.', tags: ['Not A Slug'] }),
    })
    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ code: 'knowledge.invalid_tag' })
  })

  it('creates, publishes, updates and deletes an article as an owner', async () => {
    const headers = await authFor(ADA.email)

    const created = await api.request('/api/knowledge/articles', {
      method: 'POST',
      headers,
      body: json({
        title: 'Webhook signing',
        body: 'Verify the signature header.',
        tags: ['Webhooks'],
      }),
    })
    expect(created.status).toBe(201)
    const article = (await created.json()) as { id: string; status: string; tags: string[] }
    expect(article).toMatchObject({ status: 'draft', tags: ['webhooks'] })

    const published = await api.request(`/api/knowledge/articles/${article.id}`, {
      method: 'PATCH',
      headers,
      body: json({ status: 'published', body: 'Verify the HMAC signature header first.' }),
    })
    expect(published.status).toBe(200)
    expect(await published.json()).toMatchObject({
      status: 'published',
      body: 'Verify the HMAC signature header first.',
    })

    const deleted = await api.request(`/api/knowledge/articles/${article.id}`, {
      method: 'DELETE',
      headers,
    })
    expect(deleted.status).toBe(204)
    expect((await api.request(`/api/knowledge/articles/${article.id}`, { headers })).status).toBe(
      404,
    )
  })

  it('returns 403 when a requester tries to edit a published article', async () => {
    const res = await api.request(`/api/knowledge/articles/${PUBLISHED_ID}`, {
      method: 'PATCH',
      headers: await authFor(RILEY.email),
      body: json({ title: 'Hijacked title' }),
    })
    expect(res.status).toBe(403)
  })
})
