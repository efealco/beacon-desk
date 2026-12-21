// Public surface of @beacon/api: a runtime-agnostic Hono app factory.
export { createApi, API_VERSION, type ApiOptions, type ApiRoutes } from './create-api'
export type { ApiEnv, Runtime } from './env'
export type { AuthRateLimit } from './middleware/auth-rate-limit'
