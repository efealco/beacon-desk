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

type Api = ReturnType<typeof createApi>

const JSON_HEADERS = { 'content-type': 'application/json' }
const ada = DEMO_PERSONAS[0]
const sam = DEMO_PERSONAS[1]
const riley = DEMO_PERSONAS[3]
const jonas = DEMO_PERSONAS[4]

/**
 * HTTP tests for sign-up and workspace members, through `api.request()` with the full
 * stack on PGlite. Each describe block is one user journey.
 */
describe('HTTP: sign-up and members', () => {
  let api: Api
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

  const send = (path: string, init: RequestInit = {}) => api.request(`/api${path}`, init)

  const signInAs = async (email: string, password = DEMO_PASSWORD) => {
    const res = await send('/auth/sign-in', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ email, password }),
    })
    expect(res.status).toBe(200)
    const body = (await res.json()) as { token: string }
    return { Authorization: `Bearer ${body.token}`, ...JSON_HEADERS }
  }

  const signUpBody = {
    name: 'Grace Hopper',
    email: 'grace@navy.example',
    password: 'correct horse battery',
    organizationName: 'Navy Labs',
  }

  describe('sign-up', () => {
    it('creates a workspace and returns a session for its owner, then creates a ticket and lists members', async () => {
      const res = await send('/auth/sign-up', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(signUpBody),
      })
      expect(res.status).toBe(201)
      const session = (await res.json()) as {
        token: string
        role: string
        organization: { slug: string }
      }
      expect(session).toMatchObject({ role: 'owner', organization: { slug: 'navy-labs' } })

      const headers = { Authorization: `Bearer ${session.token}`, ...JSON_HEADERS }
      const ticket = await send('/tickets', {
        method: 'POST',
        headers,
        body: JSON.stringify({ subject: 'First ticket', description: 'Hello from the owner' }),
      })
      expect(ticket.status).toBe(201)

      const list = (await (await send('/members', { headers })).json()) as {
        items: { role: string; user: { email: string } }[]
      }
      expect(list.items).toEqual([
        expect.objectContaining({
          role: 'owner',
          user: expect.objectContaining({ email: signUpBody.email }),
        }),
      ])
    })

    it('returns 409 for an email that already has an account, and 422 for a weak password', async () => {
      const duplicate = await send('/auth/sign-up', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ ...signUpBody, organizationName: 'Another Co' }),
      })
      expect(duplicate.status).toBe(409)
      expect(await duplicate.json()).toMatchObject({ code: 'user.email_taken' })

      const weak = await send('/auth/sign-up', {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ ...signUpBody, email: 'new@navy.example', password: 'short' }),
      })
      expect(weak.status).toBe(422)
      expect(await weak.json()).toMatchObject({ code: 'user.weak_password' })
    })
  })

  describe('members', () => {
    it('lets an owner add, promote and read members; requesters are refused', async () => {
      const owner = await signInAs(ada.email)

      const list = await send('/members', { headers: owner })
      expect(list.status).toBe(200)
      const { items } = (await list.json()) as { items: { role: string }[] }
      expect(items[0]?.role).toBe('owner')

      const added = await send('/members', {
        method: 'POST',
        headers: owner,
        body: JSON.stringify({
          name: 'Lena Fischer',
          email: 'lena@lumen.example',
          role: 'agent',
          initialPassword: 'lena-password-2026',
        }),
      })
      expect(added.status).toBe(201)
      const lena = (await added.json()) as { user: { id: string }; role: string }
      expect(lena.role).toBe('agent')

      const duplicate = await send('/members', {
        method: 'POST',
        headers: owner,
        body: JSON.stringify({
          name: 'Lena Fischer',
          email: 'lena@lumen.example',
          role: 'agent',
          initialPassword: 'lena-password-2026',
        }),
      })
      expect(duplicate.status).toBe(409)
      expect(await duplicate.json()).toMatchObject({ code: 'members.already_member' })

      const promoted = await send(`/members/${lena.user.id}`, {
        method: 'PATCH',
        headers: owner,
        body: JSON.stringify({ role: 'requester' }),
      })
      expect(promoted.status).toBe(200)
      expect(await promoted.json()).toMatchObject({ role: 'requester' })

      const requester = await signInAs(riley.email)
      expect((await send('/members', { headers: requester })).status).toBe(403)
    })

    it('limits an admin to agents and requesters', async () => {
      const admin = await signInAs(jonas.email)

      const agent = await send('/members', {
        method: 'POST',
        headers: admin,
        body: JSON.stringify({
          name: 'Mika Tanaka',
          email: 'mika@lumen.example',
          role: 'agent',
          initialPassword: 'mika-password-2026',
        }),
      })
      expect(agent.status).toBe(201)

      const promotion = await send(`/members/${DEMO_PERSONAS[1].id}`, {
        method: 'PATCH',
        headers: admin,
        body: JSON.stringify({ role: 'admin' }),
      })
      expect(promotion.status).toBe(403)
      expect(await promotion.json()).toMatchObject({ code: 'members.owner_required' })
    })

    it('keeps the last owner and refuses self-removal', async () => {
      const owner = await signInAs(ada.email)

      const demote = await send(`/members/${ada.id}`, {
        method: 'PATCH',
        headers: owner,
        body: JSON.stringify({ role: 'agent' }),
      })
      expect(demote.status).toBe(409)
      expect(await demote.json()).toMatchObject({ code: 'members.last_owner' })

      const self = await send(`/members/${ada.id}`, { method: 'DELETE', headers: owner })
      expect(self.status).toBe(403)
      expect(await self.json()).toMatchObject({ code: 'members.cannot_remove_self' })
    })

    it('hides other workspaces: their members are not found', async () => {
      const grace = await signInAs(signUpBody.email, signUpBody.password)

      const list = (await (await send('/members', { headers: grace })).json()) as {
        items: { user: { email: string } }[]
      }
      expect(list.items.map((m) => m.user.email)).toEqual([signUpBody.email])

      const foreign = await send(`/members/${sam.id}`, {
        method: 'PATCH',
        headers: grace,
        body: JSON.stringify({ role: 'requester' }),
      })
      expect(foreign.status).toBe(404)
    })

    it('stops a removed member from authenticating', async () => {
      const owner = await signInAs(ada.email)
      const samHeaders = await signInAs(sam.email)
      expect((await send('/auth/me', { headers: samHeaders })).status).toBe(200)

      const removed = await send(`/members/${sam.id}`, { method: 'DELETE', headers: owner })
      expect(removed.status).toBe(204)

      expect((await send('/auth/me', { headers: samHeaders })).status).toBe(401)
    })
  })
})
