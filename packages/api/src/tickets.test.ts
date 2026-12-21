import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  systemClock,
  webCryptoSessionTokens,
} from '@beacon/application'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import {
  DEMO_PASSWORD,
  DEMO_PERSONAS,
  DEMO_TICKETS,
  DrizzleUnitOfWork,
  seedDemoData,
  type DemoTicket,
} from '@beacon/db'
import { createTestDatabase } from '@beacon/db/testing'
import { createApi } from './create-api'
import { unlimitedAuth } from './testing/unlimited-auth'

interface TicketBody {
  id: string
  status: string
  priority: string
  assigneeId: string | null
  firstResponseAt: string | null
  resolvedAt: string | null
}

interface MessageBody {
  id: string
  visibility: string
  body: string
}

/** Demo tickets by position, checked so a missing entry fails loudly. */
function demoTicket(index: number): DemoTicket {
  const ticket = DEMO_TICKETS[index]
  if (!ticket) throw new Error(`No demo ticket at index ${index}.`)
  return ticket
}

const RILEY = DEMO_PERSONAS[3]
const SAM = DEMO_PERSONAS[1]
const NOOR = DEMO_PERSONAS[2]
const JSON_HEADERS = { 'content-type': 'application/json' }

describe('tickets HTTP API', () => {
  let api: ReturnType<typeof createApi>
  let close: () => Promise<void>
  const tokens = new Map<string, string>()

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

  /** Signs in once per persona and returns the auth headers. */
  const as = async (persona: { email: string }) => {
    let token = tokens.get(persona.email)
    if (!token) {
      const res = await api.request('/api/auth/sign-in', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ email: persona.email, password: DEMO_PASSWORD }),
      })
      token = ((await res.json()) as { token: string }).token
      tokens.set(persona.email, token)
    }
    return { authorization: `Bearer ${token}`, 'content-type': 'application/json' }
  }

  const send = async (
    method: string,
    path: string,
    persona: { email: string } | null,
    body?: unknown,
  ) =>
    api.request(path, {
      method,
      headers: persona ? await as(persona) : JSON_HEADERS,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })

  /** Opens a fresh ticket as Riley so each test mutates its own record. */
  const openTicket = async (subject = 'HTTP test ticket') => {
    const res = await send('POST', '/api/tickets', RILEY, {
      subject,
      description: 'Created by the HTTP test.',
    })
    expect(res.status).toBe(201)
    return (await res.json()) as TicketBody
  }

  it('lets staff update status, priority and assignee with PATCH', async () => {
    const ticket = await openTicket()

    const res = await send('PATCH', `/api/tickets/${ticket.id}`, SAM, {
      status: 'open',
      priority: 'urgent',
      assigneeId: SAM.id,
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      status: 'open',
      priority: 'urgent',
      assigneeId: SAM.id,
    })
  })

  it('unassigns with a null assigneeId', async () => {
    const ticket = await openTicket()
    await send('PATCH', `/api/tickets/${ticket.id}`, SAM, { assigneeId: SAM.id })

    const res = await send('PATCH', `/api/tickets/${ticket.id}`, SAM, { assigneeId: null })

    expect(await res.json()).toMatchObject({ assigneeId: null })
  })

  it('forbids requesters from PATCH with 403', async () => {
    const ticket = await openTicket()

    const res = await send('PATCH', `/api/tickets/${ticket.id}`, RILEY, { priority: 'urgent' })

    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ code: 'permission.ticket:update' })
  })

  it('rejects a non-staff assignee with 422 ticket.invalid_assignee', async () => {
    const ticket = await openTicket()

    const res = await send('PATCH', `/api/tickets/${ticket.id}`, SAM, { assigneeId: RILEY.id })

    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ code: 'ticket.invalid_assignee' })
  })

  it('rejects an unknown status with 422 request.invalid', async () => {
    const ticket = await openTicket()

    const res = await send('PATCH', `/api/tickets/${ticket.id}`, SAM, { status: 'archived' })

    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ code: 'request.invalid' })
  })

  it('returns 404 for PATCH on a missing ticket', async () => {
    const res = await send('PATCH', '/api/tickets/0b9e6f1a-6d1f-4c35-9d5b-1f0d4a009999', SAM, {
      priority: 'low',
    })
    expect(res.status).toBe(404)
  })

  it('returns the conversation with internal notes only for staff', async () => {
    const ticketId = demoTicket(1).id

    const staff = (await (await send('GET', `/api/tickets/${ticketId}/messages`, SAM)).json()) as {
      items: MessageBody[]
    }
    const requester = (await (
      await send('GET', `/api/tickets/${ticketId}/messages`, RILEY)
    ).json()) as { items: MessageBody[] }

    expect(staff.items.some((m) => m.visibility === 'internal')).toBe(true)
    expect(requester.items.every((m) => m.visibility === 'public')).toBe(true)
    expect(requester.items.map((m) => m.body)).toContain(
      'Thank you. Please let me know as soon as the refund is confirmed.',
    )
  })

  it('returns 404 for the conversation of a missing ticket', async () => {
    const res = await send(
      'GET',
      '/api/tickets/0b9e6f1a-6d1f-4c35-9d5b-1f0d4a009999/messages',
      RILEY,
    )
    expect(res.status).toBe(404)
  })

  it('creates a public reply (201) that stamps firstResponseAt for staff', async () => {
    const ticket = await openTicket()

    const res = await send('POST', `/api/tickets/${ticket.id}/messages`, SAM, {
      body: 'Looking into it now.',
    })

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ visibility: 'public', body: 'Looking into it now.' })
    const updated = (await (
      await send('GET', `/api/tickets/${ticket.id}`, RILEY)
    ).json()) as TicketBody
    expect(updated).toMatchObject({ status: 'open' })
    expect(updated.firstResponseAt).toEqual(expect.any(String))
  })

  it('forbids requesters from posting internal notes with 403', async () => {
    const ticket = await openTicket()

    const res = await send('POST', `/api/tickets/${ticket.id}/messages`, RILEY, {
      body: 'Not for you',
      visibility: 'internal',
    })

    expect(res.status).toBe(403)
    expect(await res.json()).toMatchObject({ code: 'permission.ticket:internal-note' })
  })

  it('reopens a resolved ticket when the requester replies', async () => {
    const res = await send('POST', `/api/tickets/${demoTicket(4).id}/messages`, RILEY, {
      body: 'This is still not right for us.',
    })
    expect(res.status).toBe(201)

    const ticket = (await (
      await send('GET', `/api/tickets/${demoTicket(4).id}`, RILEY)
    ).json()) as TicketBody
    expect(ticket).toMatchObject({ status: 'open', resolvedAt: null })
  })

  it('rejects a requester reply on a closed ticket with 422 ticket.closed', async () => {
    const ticket = await openTicket()
    await send('PATCH', `/api/tickets/${ticket.id}`, SAM, { status: 'closed' })

    const res = await send('POST', `/api/tickets/${ticket.id}/messages`, RILEY, { body: 'Hello?' })

    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ code: 'ticket.closed' })
  })

  it('rejects an empty message body with 422', async () => {
    const ticket = await openTicket()

    const res = await send('POST', `/api/tickets/${ticket.id}/messages`, RILEY, { body: '' })

    expect(res.status).toBe(422)
    expect(await res.json()).toMatchObject({ code: 'request.invalid' })
  })

  it('filters the ticket list by assignee=me, unassigned, priority and q', async () => {
    const list = async (query: string) =>
      ((await (await send('GET', `/api/tickets?${query}`, SAM)).json()) as { items: TicketBody[] })
        .items

    expect((await list('assignee=me')).every((t) => t.assigneeId === SAM.id)).toBe(true)
    expect((await list('assignee=unassigned')).every((t) => t.assigneeId === null)).toBe(true)
    expect((await list(`assignee=${NOOR.id}`)).every((t) => t.assigneeId === NOOR.id)).toBe(true)
    const urgent = await list('priority=urgent')
    expect(urgent.every((t) => t.priority === 'urgent')).toBe(true)
    expect(urgent.map((t) => t.id)).toContain(demoTicket(0).id)
    expect((await list('q=webhook')).map((t) => t.id)).toEqual([demoTicket(3).id])
  })

  it('rejects an unknown assignee filter with 422', async () => {
    const res = await send('GET', '/api/tickets?assignee=nobody', SAM)
    expect(res.status).toBe(422)
  })

  it('exposes the new fields and routes in the OpenAPI document', async () => {
    const doc = (await (await api.request('/api/openapi.json')).json()) as {
      paths: Record<string, Record<string, unknown>>
    }
    expect(Object.keys(doc.paths['/api/tickets/{id}'] ?? {})).toEqual(
      expect.arrayContaining(['get', 'patch']),
    )
    expect(Object.keys(doc.paths['/api/tickets/{id}/messages'] ?? {})).toEqual(
      expect.arrayContaining(['get', 'post']),
    )
  })
})
