import type { Clock } from '../ports/clock'
import type { IdGenerator } from '../ports/id-generator'
import type { EventPublisher } from '../ports/events'
import type { AppEvent } from '../events/app-event'
import type { ApplicationDependencies } from '../dependencies'
import { createApplication } from '../application'
import { WebCryptoPasswordHasher } from '../platform/web-crypto-password-hasher'
import { webCryptoSessionTokens } from '../platform/web-crypto-session-tokens'
import { InMemoryUnitOfWork } from './in-memory-store'
import { FakeAi, fakeAiProvider } from './fake-ai'

export { InMemoryUnitOfWork, emptyTables, type InMemoryTables } from './in-memory-store'
export { ManualJobTimer } from './manual-job-timer'
export { FakeAi, ZERO_USAGE, fakeAiProvider } from './fake-ai'

/** A clock tests can move forward explicitly. */
export class FixedClock implements Clock {
  constructor(private current = new Date('2026-01-01T09:00:00.000Z')) {}
  now = (): Date => new Date(this.current)
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms)
  }
}

/** Deterministic UUID-shaped ids: 00000000-0000-4000-8000-000000000001, ... */
export class SequentialIds implements IdGenerator {
  private counter = 0
  next = (): string => `00000000-0000-4000-8000-${String(++this.counter).padStart(12, '0')}`
}

export class RecordingEventPublisher implements EventPublisher {
  readonly events: AppEvent[] = []
  publish = (event: AppEvent): void => void this.events.push(event)
}

/** Cheap hashing for tests only. Production uses the 600k-iteration default. */
export const fastPasswordHasher = () => new WebCryptoPasswordHasher(1_000)

export interface TestContext {
  readonly deps: ApplicationDependencies & {
    readonly uow: InMemoryUnitOfWork
    readonly clock: FixedClock
    readonly events: RecordingEventPublisher
  }
  readonly app: ReturnType<typeof createApplication>
  /** The fake behind `deps.ai`: set failures and outputs, and inspect what it was shown. */
  readonly fakeAi: FakeAi
}

export function createTestContext(): TestContext {
  const ai = new FakeAi()
  const deps = {
    uow: new InMemoryUnitOfWork(),
    clock: new FixedClock(),
    ids: new SequentialIds(),
    events: new RecordingEventPublisher(),
    passwords: fastPasswordHasher(),
    sessionTokens: webCryptoSessionTokens,
    ai: fakeAiProvider(ai),
  }
  return { deps, app: createApplication(deps), fakeAi: ai }
}
export { seedMember, type SeededMember } from './seed-helpers'
