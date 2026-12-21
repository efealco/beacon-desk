import type {
  AiSuggestionId,
  AiSuggestionKind,
  ArticleId,
  OrganizationId,
  Role,
  SessionId,
  SlaTarget,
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
  /** Who caused the change. `null` for system jobs (SLA scan, automatic triage). */
  readonly actorId: UserId | null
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

export interface ArticlePublished extends EventBase<'article.published'> {
  readonly articleId: ArticleId
}

export interface ArticleUpdated extends EventBase<'article.updated'> {
  readonly articleId: ArticleId
}

export interface ArticleDeleted extends EventBase<'article.deleted'> {
  readonly articleId: ArticleId
}

/** Emitted once per ticket, target and level by the `sla.scan` job. */
export interface SlaAtRisk extends EventBase<'sla.at_risk'> {
  readonly ticketId: TicketId
  readonly target: SlaTarget
}

export interface SlaBreached extends EventBase<'sla.breached'> {
  readonly ticketId: TicketId
  readonly target: SlaTarget
}

export interface AiSuggestionCreated extends EventBase<'ai.suggestion_created'> {
  readonly suggestionId: AiSuggestionId
  readonly ticketId: TicketId
  readonly kind: AiSuggestionKind
}

export interface AiSuggestionDecided extends EventBase<'ai.suggestion_decided'> {
  readonly suggestionId: AiSuggestionId
  readonly ticketId: TicketId
  readonly decision: 'accepted' | 'rejected'
}

export interface AuthSignedIn extends EventBase<'auth.signed_in'> {
  readonly userId: UserId
  readonly sessionId: SessionId
}

export interface AuthSignedOut extends EventBase<'auth.signed_out'> {
  readonly userId: UserId
  readonly sessionId: SessionId
}

export type AppEvent =
  | TicketCreated
  | TicketUpdated
  | TicketMessageAdded
  | MemberAdded
  | MemberUpdated
  | MemberRemoved
  | ArticlePublished
  | ArticleUpdated
  | ArticleDeleted
  | SlaAtRisk
  | SlaBreached
  | AiSuggestionCreated
  | AiSuggestionDecided
  | AuthSignedIn
  | AuthSignedOut

export type AppEventType = AppEvent['type']
