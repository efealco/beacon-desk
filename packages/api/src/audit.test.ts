import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  startAuditRecorder,
  systemClock,
  webCryptoSessionTokens,
} from '@beacon/application'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { DEMO_PASSWORD, DEMO_PERSONAS, DrizzleUnitOfWork, seedDemoData } from '@beacon/db'
import { createTestDatabase } from '@beacon/db/testing'
import { createApi } from './create-api'
import { unlimitedAuth } from './testing/unlimited-auth'

type Api = ReturnType<typeof createApi>

const JSON_HEADERS = { 'content-type': 'application/json' }
const ada = DEMO_PERSONAS[0] // owner
const sam = DEMO_PERSONAS[1] // agent

/** HTTP tests for `GET /api/audit-events`, with the audit recorder subscribed to the bus. */
describe('HTTP: audit events', () => {
  let api: Api
  let close: () => Promise<void>

  beforeAll(async () => {
    const database = await createTestDatabase()
    close = database.close
    const passwords = fastPasswordHasher()
    await seedDemoData(database.db, { passwords, clock: systemClock })
    const events = new InMemoryEventBus()
    const application = createApplication({
      uow: new DrizzleUnitOfWork(database.db),
      clock: systemClock,
      ids: randomIdGenerator,
      events,
      passwords,
      sessionTokens: webCryptoSessionTokens,
      ai: fakeAiProvider(new FakeAi()),
    })
    startAuditRecorder(application, events)
    api = createApi({ authRateLimit: unlimitedAuth, runtime: 'server', events, application })
  }, 60_000)
  afterAll(() => close())

  const send = (path: string, init: RequestInit = {}) => api.request(`/api${path}`, init)

  const signInAs = async (email: string) => {
    const res = await send('/auth/sign-in', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ email, password: DEMO_PASSWORD }),
    })
    const body = (await res.json()) as { token: string }
    return { Authorization: `Bearer ${body.token}` }
  }

  it('refuses unauthenticated callers with 401', async () => {
    expect((await send('/audit-events')).status).toBe(401)
  })

  it('refuses agents with 403', async () => {
    const res = await send('/audit-events', { headers: await signInAs(sam.email) })
    expect(res.status).toBe(403)
    expect(res.headers.get('content-type')).toContain('application/problem+json')
  })

  it('lists the trail for an owner, including sign-ins and a ticket change', async () => {
    const headers = await signInAs(ada.email)
    const list = await send('/audit-events?action=ticket.updated', { headers })
    expect(list.status).toBe(200)

    const tickets = (await (await send('/tickets', { headers })).json()) as {
      items: Array<{ id: string }>
    }
    const ticketId = tickets.items[0]?.id
    expect(ticketId).toBeDefined()
    const patched = await send(`/tickets/${ticketId}`, {
      method: 'PATCH',
      headers: { ...headers, ...JSON_HEADERS },
      body: JSON.stringify({ status: 'pending' }),
    })
    expect(patched.status).toBe(200)

    // The recorder runs after the response is sent, so give the background write a turn.
    await new Promise((resolve) => setTimeout(resolve, 50))
    const body = (await (await send('/audit-events?limit=100', { headers })).json()) as {
      items: Array<{ action: string; subjectId: string | null; actorId: string | null }>
    }
    expect(body.items.some((e) => e.action === 'auth.signed_in')).toBe(true)
    expect(
      body.items.some(
        (e) => e.action === 'ticket.updated' && e.subjectId === ticketId && e.actorId !== null,
      ),
    ).toBe(true)
  })

  it('pages with nextCursor and rejects a malformed cursor', async () => {
    const headers = await signInAs(ada.email)
    const first = (await (await send('/audit-events?limit=1', { headers })).json()) as {
      items: unknown[]
      nextCursor: string | null
    }
    expect(first.items).toHaveLength(1)
    expect(first.nextCursor).not.toBeNull()

    const second = await send(`/audit-events?limit=1&cursor=${first.nextCursor}`, { headers })
    expect(second.status).toBe(200)
    expect((await send('/audit-events?cursor=not-a-cursor', { headers })).status).toBe(422)
  })
})
