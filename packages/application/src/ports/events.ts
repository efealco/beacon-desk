import type { OrganizationId } from '@beacon/domain'
import type { AppEvent } from '../events/app-event'

export interface EventPublisher {
  publish(event: AppEvent): void
}

export type EventListener = (event: AppEvent) => void

export interface EventSubscriber {
  /** Listens to every event of one organization. Returns an unsubscribe function. */
  subscribe(organizationId: OrganizationId, listener: EventListener): () => void
}
