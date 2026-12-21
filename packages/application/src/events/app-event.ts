import type {
  OrganizationId,
  Role,
  TicketId,
  TicketMessageId,
  TicketMessageVisibility,
  UserId,
} from '@beacon/domain'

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

export interface MemberAdded extends EventBase<'member.added'> {
  readonly userId: UserId
  readonly role: Role
}

export interface MemberUpdated extends EventBase<'member.updated'> {
  readonly userId: UserId
  readonly role: Role
}

export interface MemberRemoved extends EventBase<'member.removed'> {
  readonly userId: UserId
}

export interface TicketUpdated extends EventBase<'ticket.updated'> {
  readonly ticketId: TicketId
  /** Names of the fields that changed, e.g. `status`, `assigneeId`. */
  readonly changes: readonly string[]
}

export interface TicketMessageAdded extends EventBase<'ticket.message_added'> {
  readonly ticketId: TicketId
  readonly messageId: TicketMessageId
  readonly visibility: TicketMessageVisibility
}

/** One member per line, so parallel work packages append without conflicts. */
export type AppEvent =
  TicketCreated | TicketUpdated | TicketMessageAdded | MemberAdded | MemberUpdated | MemberRemoved

export type AppEventType = AppEvent['type']
