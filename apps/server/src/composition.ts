import {
  AUTH_RATE_LIMIT_WINDOW_SECONDS,
  createApplication,
  EMAIL_AND_IP_ATTEMPT_LIMIT,
  InMemoryEventBus,
  IP_ATTEMPT_LIMIT,
  randomIdGenerator,
  SlidingWindowRateLimiter,
  startAuditRecorder,
  startAutoTriage,
  systemClock,
  WebCryptoPasswordHasher,
  webCryptoSessionTokens,
} from '@beacon/application'
import { createApi, type AuthRateLimit } from '@beacon/api'
import { getConnInfo } from '@hono/node-server/conninfo'
import type { Context } from 'hono'
import { DrizzleUnitOfWork, migrate, seedDemoData } from '@beacon/db'
import { createNodePostgresDatabase } from '@beacon/db/node-postgres'
import { registerSlaJobs } from '@beacon/application'
import { SwitchableAiProvider } from '@beacon/ai'
import type { Config } from './config'
import { PgBossJobQueue } from './jobs/pg-boss-job-queue'

/**
 * Composition root of the Node runtime: the only place that picks concrete adapters.
 * Mirrors packages/runtime-browser/src/browser-backend.ts; keep the two in step.
 */
export async function compose(config: Config) {
  const { db, pool } = createNodePostgresDatabase(config.DATABASE_URL)

  const applied = await migrate(db)
  if (applied.length > 0) console.info(`[db] applied migrations: ${applied.join(', ')}`)

  const passwords = new WebCryptoPasswordHasher()
  if (config.SEED_DEMO_DATA && (await seedDemoData(db, { passwords, clock: systemClock }))) {
    console.info('[db] seeded the demo workspace')
  }

  // Claude when the server has a key, otherwise the deterministic demo adapters.
  const ai = new SwitchableAiProvider('server')
  if (config.ANTHROPIC_API_KEY) ai.useClaude(config.ANTHROPIC_API_KEY)
  console.info(`[ai] provider: ${ai.current().kind}`)

  const events = new InMemoryEventBus()
  const application = createApplication({
    uow: new DrizzleUnitOfWork(db),
    clock: systemClock,
    ids: randomIdGenerator,
    events,
    passwords,
    sessionTokens: webCryptoSessionTokens,
    ai,
  })
  startAutoTriage(application, events)
  startAuditRecorder(application, events)

  const jobs = new PgBossJobQueue(config.DATABASE_URL)
  await registerSlaJobs(jobs, application.sla, config.SLA_SCAN_INTERVAL_SECONDS * 1000)
  await jobs.start()

  return {
    api: createApi({
      application,
      runtime: 'server',
      events,
      authRateLimit: authRateLimitFor(config),
    }),
    events,
    dispose: async () => {
      await jobs.stop()
      await pool.end()
    },
  }
}

/** Real sign-in limits: 5 attempts per email and IP, and 20 per IP, per 15 minutes. */
function authRateLimitFor(config: Config): AuthRateLimit {
  const clock = systemClock
  return {
    emailAndIp: new SlidingWindowRateLimiter({
      limit: EMAIL_AND_IP_ATTEMPT_LIMIT,
      windowSeconds: AUTH_RATE_LIMIT_WINDOW_SECONDS,
      clock,
    }),
    ip: new SlidingWindowRateLimiter({
      limit: IP_ATTEMPT_LIMIT,
      windowSeconds: AUTH_RATE_LIMIT_WINDOW_SECONDS,
      clock,
    }),
    clientAddress: clientAddressFor(config.TRUST_PROXY),
  }
}

/** The socket address, or the first forwarded address when the proxy is trusted. */
function clientAddressFor(trustProxy: boolean) {
  return (c: Context): string | null => {
    if (trustProxy) {
      const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim()
      if (forwarded) return forwarded
    }
    return getConnInfo(c).remote.address ?? null
  }
}
