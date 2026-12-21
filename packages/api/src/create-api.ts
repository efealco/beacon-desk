import type { Application, EventSubscriber } from '@beacon/application'
import type { Runtime } from './env'
import { authenticate } from './middleware/authenticate'
import { errorHandler } from './middleware/error-handler'
import { problem } from './problem'
import { createRouter } from './router'
import { authRoutes } from './routes/auth'
import { membersRoutes } from './routes/members'
import { DEFAULT_KEEP_ALIVE_MS, eventRoutes } from './routes/events'
import { systemRoutes } from './routes/system'
import { ticketRoutes } from './routes/tickets'
import { knowledgeRoutes } from './routes/knowledge'
import { slaRoutes } from './routes/sla'
import { aiRoutes } from './routes/ai'
import { auditRoutes } from './routes/audit'
import type { AuthRateLimit } from './middleware/auth-rate-limit'
import { analyticsRoutes } from './routes/analytics'

export interface ApiOptions {
  readonly application: Application
  readonly runtime: Runtime
  /** Realtime subscriber for `GET /api/events/stream`; the same bus the use cases publish to. */
  readonly events: EventSubscriber
  /** Keep-alive interval for the event stream. Tests shorten it. */
  readonly keepAliveMs?: number
  /**
   * Sign-in and sign-up limiters. Required so every runtime states its choice: the server
   * passes real limiters, the browser passes no-op ones.
   */
  readonly authRateLimit: AuthRateLimit
}

export const API_VERSION = '0.1.0'

function buildRoutes() {
  // Chained so the full route table stays in the type (used by the typed web client).
  return createRouter()
    .route('/', systemRoutes)
    .route('/', authRoutes)
    .route('/', ticketRoutes)
    .route('/', membersRoutes)
    .route('/', eventRoutes)
    .route('/', knowledgeRoutes)
    .route('/', slaRoutes)
    .route('/', aiRoutes)
    .route('/', auditRoutes)
    .route('/', analyticsRoutes)
}

export type ApiRoutes = ReturnType<typeof buildRoutes>

/**
 * Builds the HTTP API. Runtime-agnostic: it only needs an `Application`, and exposes a
 * standard `fetch(Request) => Response`, so Node and the service worker host it alike.
 * All paths are under `/api`.
 */
export function createApi({
  application,
  runtime,
  events,
  keepAliveMs = DEFAULT_KEEP_ALIVE_MS,
  authRateLimit,
}: ApiOptions) {
  const api = createRouter().basePath('/api')

  api.use(async (c, next) => {
    c.set('application', application)
    c.set('runtime', runtime)
    c.set('events', events)
    c.set('keepAliveMs', keepAliveMs)
    c.set('authRateLimit', authRateLimit)
    await next()
  })
  api.use(authenticate)

  api.route('/', buildRoutes())

  api.openAPIRegistry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
  })
  api.doc31('/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'Beacon Desk API',
      version: API_VERSION,
      description: 'AI-assisted, multi-tenant helpdesk API. Errors use RFC 9457 problem details.',
    },
  })

  api.notFound(() => problem(404, 'route.not_found', 'No such endpoint.'))
  api.onError(errorHandler)
  return api
}
