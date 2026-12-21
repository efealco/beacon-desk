import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { secureHeaders } from 'hono/secure-headers'
import type { createApi } from '@beacon/api'
import type { Config } from './config'

/** Node-only HTTP concerns wrapped around the runtime-agnostic API. */
export function createHttpApp(api: ReturnType<typeof createApi>, config: Config) {
  const app = new Hono()
  app.use(secureHeaders())
  app.use(
    '/api/*',
    cors({
      origin: config.CORS_ORIGINS.split(',').map((origin) => origin.trim()),
      allowHeaders: ['authorization', 'content-type'],
      allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    }),
  )
  app.route('/', api)
  return app
}
