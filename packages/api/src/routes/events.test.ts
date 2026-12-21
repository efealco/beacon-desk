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
import { createApi } from '../create-api'
import { unlimitedAuth } from '../testing/unlimited-auth'

/** Reads an SSE body incrementally, so tests can wait for one frame at a time. */
class SseReader {
  private buffer = ''
  private readonly decoder = new TextDecoder()
  private readonly reader: ReadableStreamDefaultReader<Uint8Array>

  constructor(body: ReadableStream<Uint8Array>) {
    this.reader = body.getReader()
  }

  /** Resolves with everything read so far once `needle` matches; rejects after 3 s. */
  async waitFor(needle: string | RegExp): Promise<string> {
    const deadline = Date.now() + 3_000
    const matches = () =>
      typeof needle === 'string' ? this.buffer.includes(needle) : needle.test(this.buffer)
    while (!matches()) {
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${needle}`)
      const { done, value } = await this.reader.read()
      if (done) throw new Error(`Stream ended before ${needle}`)
      this.buffer += this.decoder.decode(value, { stream: true })
    }
    return this.buffer
  }

  cancel(): Promise<void> {
    return this.reader.cancel()
  }
}

/** Matches one complete frame: `event:`, then `data:`, then `id:` (the order Hono writes). */
const frameOf = (type: string) => new RegExp(`event: ${type}\\ndata: (.+)\\nid: \\d+\\n\\n`)

describe('GET /api/events/stream', () => {
  let api: ReturnType<typeof createApi>
  let events: InMemoryEventBus
  let close: () => Promise<void>

  beforeAll(async () => {
    const database = await createTestDatabase()
    close = database.close
    const passwords = fastPasswordHasher()
    await seedDemoData(database.db, { passwords, clock: systemClock })
    events = new InMemoryEventBus()
    api = createApi({
      authRateLimit: unlimitedAuth,
      runtime: 'server',
      events,
      keepAliveMs: 20,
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
    const body = (await res.json()) as { token: string }
    return { authorization: `Bearer ${body.token}` }
  }

  const openStream = async (headers: Record<string, string>) => {
    const res = await api.request('/api/events/stream', { headers })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toContain('text/event-stream')
    expect(res.headers.get('cache-control')).toBe('no-cache')
    expect(res.headers.get('x-accel-buffering')).toBe('no')
    if (!res.body) throw new Error('Expected a streaming body')
    return new SseReader(res.body)
  }

  const createTicket = (headers: Record<string, string>) =>
    api.request('/api/tickets', {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({
        subject: 'Realtime test ticket',
        description: 'Created by the events stream test.',
      }),
    })

  it('requires an authenticated actor', async () => {
    const res = await api.request('/api/events/stream')
    expect(res.status).toBe(401)
    expect(res.headers.get('content-type')).toContain('application/problem+json')
    expect(await res.json()).toMatchObject({ status: 401, code: 'auth.unauthenticated' })
  })

  it('sends ready, then delivers organization events to staff', async () => {
    const agent = await signIn(DEMO_PERSONAS[1].email)
    const stream = await openStream(agent)
    expect(await stream.waitFor('event: ready')).toContain('"receivesEvents":true')

    const created = await createTicket(agent)
    expect(created.status).toBe(201)
    const ticket = (await created.json()) as { id: string; createdAt: string }

    const text = await stream.waitFor(frameOf('ticket.created'))
    const match = frameOf('ticket.created').exec(text)
    if (!match) throw new Error('Expected a ticket.created frame')
    const payload = JSON.parse(match[1] ?? '{}') as Record<string, unknown>
    expect(payload).toMatchObject({ type: 'ticket.created', ticketId: ticket.id })
    expect(payload.occurredAt).toBe(ticket.createdAt)
    expect(typeof payload.organizationId).toBe('string')
    await stream.cancel()
  })

  it('sends only keep-alives to requesters', async () => {
    const requester = await signIn(DEMO_PERSONAS[3].email)
    const stream = await openStream(requester)
    expect(await stream.waitFor('event: ready')).toContain('"receivesEvents":false')

    expect((await createTicket(requester)).status).toBe(201)

    const text = await stream.waitFor(': keep-alive')
    expect(text).not.toContain('event: ticket.created')
    await stream.cancel()
  })

  it('subscribes staff while open and releases the subscription on disconnect', async () => {
    const agent = await signIn(DEMO_PERSONAS[1].email)
    const { organization } = (await (
      await api.request('/api/auth/me', { headers: agent })
    ).json()) as { organization: { id: string } }
    const organizationId = organization.id as never

    const before = events.listenerCount(organizationId)
    const stream = await openStream(agent)
    await stream.waitFor('event: ready')
    expect(events.listenerCount(organizationId)).toBe(before + 1)

    await stream.cancel()
    const deadline = Date.now() + 3_000
    while (events.listenerCount(organizationId) !== before && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    expect(events.listenerCount(organizationId)).toBe(before)
  })
})
