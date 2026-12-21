import type { OrganizationId, TicketId } from '@beacon/domain'

/**
 * Integration events published after a unit of work commits. They drive realtime
 * updates (SSE) and background jobs. Add new events to the `AppEvent` union.
 * Events carry ids, not entities: subscribers re-read what they need.
 */
interface EventBase<Type extends string> {
  readonly type: Type
  readonly organizationId: OrganizationId
  readonly occurredAt: Date
}

export interface TicketCreated extends EventBase<'ticket.created'> {
  readonly ticketId: TicketId
}

export type AppEvent = TicketCreated

export type AppEventType = AppEvent['type']
