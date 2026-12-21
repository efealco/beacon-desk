import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  systemClock,
  webCryptoSessionTokens,
  type Application,
} from '@beacon/application'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { asOrganizationId, asTicketId, asUserId, type Actor } from '@beacon/domain'
import { createTestDatabase } from '../testing'
import { DrizzleUnitOfWork } from '../unit-of-work'
import {
  DEMO_ORGANIZATION,
  DEMO_PERSONAS,
  DEMO_TICKETS,
  type DemoPersona,
  type DemoTicket,
} from '../seed/demo-data'
import { seedDemoData } from '../seed/seed-demo'
import type { Database } from '../database'

/** Demo tickets by position, checked so a missing entry fails loudly. */
function demoTicket(index: number): DemoTicket {
  const ticket = DEMO_TICKETS[index]
  if (!ticket) throw new Error(`No demo ticket at index ${index}.`)
  return ticket
}

/**
 * Ticket workflow through the real use cases against PGlite: messages, lifecycle timestamps,
 * update, and the list filters (including LIKE escaping).
 */
describe('ticket workflow (PGlite)', () => {
  let db: Database
  let close: () => Promise<void>
  let app: Application

  const actorOf = (persona: DemoPersona): Actor => ({
    userId: asUserId(persona.id),
    organizationId: asOrganizationId(DEMO_ORGANIZATION.id),
    role: persona.role,
  })
  const ADA = actorOf(DEMO_PERSONAS[0])
  const SAM = actorOf(DEMO_PERSONAS[1])
  const RILEY = actorOf(DEMO_PERSONAS[3])
  const ticketId = (index: number) => asTicketId(demoTicket(index).id)

  // One migrated, seeded database per file: PGlite start-up dominates the cost of each test.
  // Tests that mutate demo tickets use a different ticket from the ones the others read.
  beforeAll(async () => {
    ;({ db, close } = await createTestDatabase())
    const passwords = fastPasswordHasher()
    await seedDemoData(db, { passwords, clock: systemClock })
    app = createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock: systemClock,
      ids: randomIdGenerator,
      events: new InMemoryEventBus(),
      passwords,
      sessionTokens: webCryptoSessionTokens,
      ai: fakeAiProvider(new FakeAi()),
    })
  })
  afterAll(() => close())

  it('seeds conversations, with internal notes hidden from requesters', async () => {
    const staffView = await app.tickets.listMessages.execute(SAM, ticketId(1))
    const requesterView = await app.tickets.listMessages.execute(RILEY, ticketId(1))

    expect(staffView.some((m) => m.visibility === 'internal')).toBe(true)
    expect(requesterView.every((m) => m.visibility === 'public')).toBe(true)
    expect(requesterView.length).toBeLessThan(staffView.length)
  })

  it('seeds response and resolution timestamps from the conversation', async () => {
    const unanswered = await app.tickets.get.execute(RILEY, ticketId(0))
    const answered = await app.tickets.get.execute(RILEY, ticketId(1))
    const resolved = await app.tickets.get.execute(RILEY, ticketId(4))

    expect(unanswered.firstResponseAt).toBeNull()
    expect(answered.firstResponseAt).toBeInstanceOf(Date)
    expect(resolved.status).toBe('resolved')
    expect(resolved.resolvedAt).toBeInstanceOf(Date)
  })

  it('persists a status change to resolved and its reopening', async () => {
    await app.tickets.update.execute(SAM, { ticketId: ticketId(1), status: 'resolved' })
    const resolved = await app.tickets.get.execute(SAM, ticketId(1))
    expect(resolved.resolvedAt).toBeInstanceOf(Date)

    await app.tickets.addMessage.execute(RILEY, { ticketId: ticketId(1), body: 'Still broken.' })

    expect(await app.tickets.get.execute(SAM, ticketId(1))).toMatchObject({
      status: 'open',
      resolvedAt: null,
    })
  })

  it('persists new messages and returns them oldest first', async () => {
    const before = (await app.tickets.listMessages.execute(ADA, ticketId(2))).length
    await app.tickets.addMessage.execute(SAM, { ticketId: ticketId(2), body: 'First reply' })
    await app.tickets.addMessage.execute(RILEY, { ticketId: ticketId(2), body: 'Second reply' })

    const messages = await app.tickets.listMessages.execute(ADA, ticketId(2))

    expect(messages).toHaveLength(before + 2)
    const times = messages.map((m) => m.createdAt.getTime())
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(messages.at(-1)?.body).toBe('Second reply')
  })

  it('filters by assignee, priority and a literal search term', async () => {
    await app.tickets.create.execute(RILEY, { subject: 'Refund 100% of fees', description: 'x' })

    const unassigned = await app.tickets.list.execute(SAM, { assignee: 'unassigned' })
    const high = await app.tickets.list.execute(SAM, { priority: 'high' })
    const percent = await app.tickets.list.execute(SAM, { q: '%' })
    const underscore = await app.tickets.list.execute(SAM, { q: '_' })
    const mine = await app.tickets.list.execute(SAM, { assignee: 'me' })

    expect(unassigned.items.every((t) => t.assigneeId === null)).toBe(true)
    // The demo history adds more high-priority tickets, so check every result instead of one.
    expect(high.items.length).toBeGreaterThan(0)
    expect(high.items.every((t) => t.priority === 'high')).toBe(true)
    // The seeded "down 40%" description matches too; the wildcard itself must not match everything.
    expect(percent.items.map((t) => t.subject)).toContain('Refund 100% of fees')
    expect(percent.items).toHaveLength(2)
    expect(underscore.items).toEqual([])
    expect(mine.items.every((t) => t.assigneeId === SAM.userId)).toBe(true)
  })

  it('searches the description case-insensitively', async () => {
    const page = await app.tickets.list.execute(SAM, { q: 'INV-2291' })
    expect(page.items.map((t) => t.id)).toEqual([demoTicket(1).id])
  })

  it('updates status, priority and assignee in one call', async () => {
    const updated = await app.tickets.update.execute(ADA, {
      ticketId: ticketId(0),
      status: 'pending',
      priority: 'low',
      assigneeId: asUserId(DEMO_PERSONAS[2].id),
    })

    expect(updated).toMatchObject({
      status: 'pending',
      priority: 'low',
      assigneeId: DEMO_PERSONAS[2].id,
    })
  })
})
