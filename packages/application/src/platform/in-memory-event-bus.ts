import type { OrganizationId } from '@beacon/domain'
import type { AppEvent } from '../events/app-event'
import type { EventListener, EventPublisher, EventSubscriber } from '../ports/events'

/**
 * Process-local pub/sub. Enough for one Node process or one service worker. Scaling the
 * server horizontally means swapping this for Postgres LISTEN/NOTIFY (see ADR 0001).
 */
export class InMemoryEventBus implements EventPublisher, EventSubscriber {
  private readonly listeners = new Map<OrganizationId, Set<EventListener>>()

  publish(event: AppEvent): void {
    for (const listener of this.listeners.get(event.organizationId) ?? []) {
      try {
        listener(event)
      } catch (error) {
        // One failing subscriber must not break the publisher or other subscribers.
        console.error('[event-bus] listener failed', error)
      }
    }
  }

  subscribe(organizationId: OrganizationId, listener: EventListener): () => void {
    const set = this.listeners.get(organizationId) ?? new Set<EventListener>()
    set.add(listener)
    this.listeners.set(organizationId, set)
    return () => {
      set.delete(listener)
      if (set.size === 0) this.listeners.delete(organizationId)
    }
  }

  /** Number of live subscribers for one organization. Used by tests to prove unsubscription. */
  listenerCount(organizationId: OrganizationId): number {
    return this.listeners.get(organizationId)?.size ?? 0
  }
}
