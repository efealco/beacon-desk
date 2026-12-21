import type { AiProvider } from './ai/ports'
import type { Clock } from './ports/clock'
import type { PasswordHasher, SessionTokens } from './ports/crypto'
import type { EventPublisher } from './ports/events'
import type { IdGenerator } from './ports/id-generator'
import type { UnitOfWork } from './ports/unit-of-work'

/**
 * Everything the application layer needs from the outside world. Each runtime
 * (Node server, browser service worker, tests) builds one of these in its
 * composition root. Add a port here when a module needs a new capability.
 */
export interface ApplicationDependencies {
  readonly uow: UnitOfWork
  readonly clock: Clock
  readonly ids: IdGenerator
  readonly events: EventPublisher
  readonly passwords: PasswordHasher
  readonly sessionTokens: SessionTokens
  /** The active AI adapter, resolved on every call (demo or Claude). */
  readonly ai: AiProvider
}
