import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  createApplication,
  InMemoryEventBus,
  randomIdGenerator,
  SlidingWindowRateLimiter,
  systemClock,
  webCryptoSessionTokens,
} from '@beacon/application'
import { FixedClock } from '@beacon/application/testing'
import { FakeAi, fakeAiProvider, fastPasswordHasher } from '@beacon/application/testing'
import { DEMO_PASSWORD, DEMO_PERSONAS, DrizzleUnitOfWork, seedDemoData } from '@beacon/db'
import { createTestDatabase } from '@beacon/db/testing'
import { createApi } from './create-api'

type Api = ReturnType<typeof createApi>

const JSON_HEADERS = { 'content-type': 'application/json' }
const ada = DEMO_PERSONAS[0]
const sam = DEMO_PERSONAS[1]
const jonas = DEMO_PERSONAS[4]
const WINDOW_SECONDS = 15 * 60

/**
 * HTTP tests for sign-in limits with a real limiter and a fixed clock. Two attempts per
 * email and IP, twenty per IP, all from one client address.
 */
describe('HTTP: sign-in rate limiting', () => {
  let api: Api
  let close: () => Promise<void>
  let clock: FixedClock

  beforeAll(async () => {
    const database = await createTestDatabase()
    close = database.close
    const passwords = fastPasswordHasher()
    await seedDemoData(database.db, { passwords, clock: systemClock })
    clock = new FixedClock(new Date('2026-01-01T09:00:00Z'))
    const events = new InMemoryEventBus()
    api = createApi({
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
      authRateLimit: {
        emailAndIp: new SlidingWindowRateLimiter({
          limit: 2,
          windowSeconds: WINDOW_SECONDS,
          clock,
        }),
        ip: new SlidingWindowRateLimiter({ limit: 20, windowSeconds: WINDOW_SECONDS, clock }),
        clientAddress: () => '203.0.113.7',
      },
    })
  }, 60_000)
  afterAll(() => close())

  const attempt = (email: string, password: string, headers: Record<string, string> = {}) =>
    api.request('/api/auth/sign-in', {
      method: 'POST',
      headers: { ...JSON_HEADERS, ...headers },
      body: JSON.stringify({ email, password }),
    })

  it('answers 429 problem+json with Retry-After once an email and IP are over the limit', async () => {
    expect((await attempt(ada.email, 'wrong')).status).toBe(401)
    expect((await attempt(ada.email, 'wrong')).status).toBe(401)

    const limited = await attempt(ada.email, 'wrong')
    expect(limited.status).toBe(429)
    expect(limited.headers.get('content-type')).toContain('application/problem+json')
    expect(limited.headers.get('retry-after')).toBe(String(WINDOW_SECONDS))
    expect(await limited.json()).toMatchObject({ status: 429, code: 'auth.rate_limited' })
  })

  it('still lets the same IP try another email', async () => {
    expect((await attempt(sam.email, DEMO_PASSWORD)).status).toBe(200)
  })

  it('normalizes the email so case changes do not reset the limit', async () => {
    expect((await attempt(ada.email.toUpperCase(), 'wrong')).status).toBe(429)
  })

  it('allows attempts again once the window has passed', async () => {
    clock.advance(WINDOW_SECONDS * 1000)
    expect((await attempt(ada.email, DEMO_PASSWORD)).status).toBe(200)
  })

  it('clears the email key after a successful sign-in', async () => {
    // One failure, a success (which clears the key), then two more failures are still allowed.
    expect((await attempt(jonas.email, 'wrong')).status).toBe(401)
    expect((await attempt(jonas.email, DEMO_PASSWORD)).status).toBe(200)
    expect((await attempt(jonas.email, 'wrong')).status).toBe(401)
    expect((await attempt(jonas.email, 'wrong')).status).toBe(401)
  })
})
