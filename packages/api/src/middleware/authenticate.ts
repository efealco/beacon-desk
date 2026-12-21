import type { Context, MiddlewareHandler } from 'hono'
import { unauthenticated, type Actor } from '@beacon/domain'
import type { Authentication } from '@beacon/application'
import type { ApiEnv } from '../env'

const BEARER = /^Bearer\s+([A-Za-z0-9_-]{20,})$/

/**
 * Resolves `Authorization: Bearer <token>` into `c.var.auth`. It never rejects by itself;
 * handlers that need a user call `requireActor(c)`. Bearer tokens (not cookies) are used
 * because the browser runtime's service worker cannot read cookies (ADR 0003).
 */
export const authenticate: MiddlewareHandler<ApiEnv> = async (c, next) => {
  const match = BEARER.exec(c.req.header('authorization') ?? '')
  c.set(
    'auth',
    match?.[1] ? await c.var.application.identity.authenticate.execute(match[1]) : undefined,
  )
  await next()
}

export function requireAuth(c: Context<ApiEnv>): Authentication {
  const auth = c.var.auth
  if (!auth) throw unauthenticated()
  return auth
}

export const requireActor = (c: Context<ApiEnv>): Actor => requireAuth(c).actor
