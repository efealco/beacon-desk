import type { Context, MiddlewareHandler } from 'hono'
import type { RateLimiter } from '@beacon/application'
import type { ApiEnv } from '../env'
import { problem } from '../problem'

/**
 * Limits for sign-in and sign-up. Supplied by the composition root: the server builds real
 * limiters, the browser runtime passes no-op ones. The routes never check the runtime.
 */
export interface AuthRateLimit {
  /** Keyed by normalized email and client address. */
  readonly emailAndIp: RateLimiter
  /** Keyed by client address. */
  readonly ip: RateLimiter
  /** The address of the caller, or `null` when unknown. Trusting proxy headers is decided here. */
  readonly clientAddress: (c: Context) => string | null
}

/** Client address used for keys. Falls back to a shared bucket when the address is unknown. */
export const authAddress = (c: Context<ApiEnv>): string =>
  c.var.authRateLimit.clientAddress(c) ?? 'unknown'

export const emailAndIpKey = (email: string, address: string) =>
  `email:${email.trim().toLowerCase()}|ip:${address}`

/**
 * Runs before validation on sign-in and sign-up. Consumes one attempt from the IP limiter and
 * one from the email-and-IP limiter; a denial answers 429 problem+json with `Retry-After`.
 * A malformed body has no email and is counted against the IP only; validation rejects it next.
 */
export const rateLimitAuthAttempts: MiddlewareHandler<ApiEnv> = async (c, next) => {
  const { emailAndIp, ip } = c.var.authRateLimit
  const address = authAddress(c)

  const byIp = await ip.consume(`ip:${address}`)
  if (!byIp.allowed) return tooMany(byIp.retryAfterSeconds)

  const byEmail = await emailAndIp.consume(emailAndIpKey(await emailFrom(c), address))
  if (!byEmail.allowed) return tooMany(byEmail.retryAfterSeconds)

  await next()
}

/** Reads `email` from the JSON body. Hono caches the parsed body, so validation can read it again. */
async function emailFrom(c: Context): Promise<string> {
  try {
    const body: unknown = await c.req.json()
    if (body && typeof body === 'object' && 'email' in body && typeof body.email === 'string') {
      return body.email
    }
  } catch {
    // Not JSON: validation answers 422 after this middleware.
  }
  return ''
}

function tooMany(retryAfterSeconds: number): Response {
  const response = problem(429, 'auth.rate_limited', 'Too many attempts. Try again later.', {
    retryAfterSeconds,
  })
  response.headers.set('retry-after', String(retryAfterSeconds))
  return response
}
