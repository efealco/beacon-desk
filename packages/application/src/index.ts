// Public surface of @beacon/application: use cases, ports and platform-neutral adapters.
export * from './application'
export * from './dependencies'
export * from './events/app-event'
export * from './shared/pagination'

export type * from './ports/clock'
export type * from './ports/crypto'
export type * from './ports/events'
export type * from './ports/id-generator'
export type * from './ports/unit-of-work'
export type * from './identity/ports'
export type * from './tickets/ports'

export type { SignInInput, SignInResult } from './identity/sign-in'
export type { Authentication } from './identity/authenticate'
export type { CurrentUser } from './identity/get-current-user'
export type { CreateTicketInput } from './tickets/create-ticket'
export type { ListTicketsInput } from './tickets/list-tickets'

// Platform-neutral adapters: they use only Web-standard APIs, so every runtime shares them.
export { systemClock } from './platform/system-clock'
export { randomIdGenerator } from './platform/random-id-generator'
export { WebCryptoPasswordHasher } from './platform/web-crypto-password-hasher'
export { webCryptoSessionTokens } from './platform/web-crypto-session-tokens'
export { InMemoryEventBus } from './platform/in-memory-event-bus'
export type { SignUpInput } from './identity/sign-up'
