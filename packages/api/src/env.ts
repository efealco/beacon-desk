import type { Application, Authentication, EventSubscriber } from '@beacon/application'

export type Runtime = 'server' | 'browser'

/** Hono context typing shared by every router. */
export interface ApiEnv {
  Variables: {
    application: Application
    runtime: Runtime
    events: EventSubscriber
    /** Interval between `: keep-alive` comments on the event stream. */
    keepAliveMs: number
    /** Set by `authenticate` when the request carries a valid bearer token. */
    auth: Authentication | undefined
  }
}
