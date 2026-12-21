// Public surface of @beacon/contracts: the HTTP API as zod schemas + OpenAPI route
// definitions. Single source of truth for request validation, response types and docs.
export * from './common'
export * from './system'
export * from './auth'
export * from './tickets'
export * from './members'
export * from './events'
export * from './knowledge'
export * from './sla'
export * from './ai'
export * from './audit'
export * from './analytics'

export type { z } from '@hono/zod-openapi'
