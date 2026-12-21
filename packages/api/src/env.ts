import type { Application, Authentication } from '@beacon/application'

export type Runtime = 'server' | 'browser'

/** Hono context typing shared by every router. */
export interface ApiEnv {
  Variables: {
    application: Application
    runtime: Runtime
    /** Set by `authenticate` when the request carries a valid bearer token. */
    auth: Authentication | undefined
  }
}
