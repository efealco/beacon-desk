import type { NewAuditEvent } from '@beacon/domain'
import type { AppEvent } from '../events/app-event'

/**
 * Maps every integration event to the audit row that describes it. The `switch` ends in a
 * `never` check, so adding an AppEvent without a mapping fails to compile.
 * Only ids, enums and changed field names are copied: never bodies, names or emails.
 */
export function auditEntryFor(event: AppEvent): NewAuditEvent {
  const base = {
    organizationId: event.organizationId,
    actorId: event.actorId,
    action: event.type,
    occurredAt: event.occurredAt,
  }
  switch (event.type) {
    case 'ticket.created':
      return {
        ...base,
        subjectType: 'ticket',
        subjectId: event.ticketId,
        summary: 'Created a ticket',
        metadata: {},
      }
    case 'ticket.updated':
      return {
        ...base,
        subjectType: 'ticket',
        subjectId: event.ticketId,
        summary: `Updated the ticket: ${event.changes.join(', ')}`,
        metadata: { changes: [...event.changes] },
      }
    case 'ticket.message_added':
      return {
        ...base,
        subjectType: 'ticket',
        subjectId: event.ticketId,
        summary: `Added a ${event.visibility} message`,
        metadata: { messageId: event.messageId, visibility: event.visibility },
      }
    case 'member.added':
      return {
        ...base,
        subjectType: 'member',
        subjectId: event.userId,
        summary: `Added a member as ${event.role}`,
        metadata: { role: event.role },
      }
    case 'member.updated':
      return {
        ...base,
        subjectType: 'member',
        subjectId: event.userId,
        summary: `Changed a member role to ${event.role}`,
        metadata: { role: event.role },
      }
    case 'member.removed':
      return {
        ...base,
        subjectType: 'member',
        subjectId: event.userId,
        summary: 'Removed a member',
        metadata: {},
      }
    case 'article.published':
      return {
        ...base,
        subjectType: 'article',
        subjectId: event.articleId,
        summary: 'Published an article',
        metadata: {},
      }
    case 'article.updated':
      return {
        ...base,
        subjectType: 'article',
        subjectId: event.articleId,
        summary: 'Updated an article',
        metadata: {},
      }
    case 'article.deleted':
      return {
        ...base,
        subjectType: 'article',
        subjectId: event.articleId,
        summary: 'Deleted an article',
        metadata: {},
      }
    case 'sla.at_risk':
      return {
        ...base,
        subjectType: 'ticket',
        subjectId: event.ticketId,
        summary: `SLA ${event.target} target at risk`,
        metadata: { target: event.target },
      }
    case 'sla.breached':
      return {
        ...base,
        subjectType: 'ticket',
        subjectId: event.ticketId,
        summary: `SLA ${event.target} target breached`,
        metadata: { target: event.target },
      }
    case 'ai.suggestion_created':
      return {
        ...base,
        subjectType: 'ai_suggestion',
        subjectId: event.suggestionId,
        summary: `Created a ${event.kind} suggestion`,
        metadata: { kind: event.kind, ticketId: event.ticketId },
      }
    case 'ai.suggestion_decided':
      return {
        ...base,
        subjectType: 'ai_suggestion',
        subjectId: event.suggestionId,
        summary: `${event.decision === 'accepted' ? 'Accepted' : 'Rejected'} an AI suggestion`,
        metadata: { decision: event.decision, ticketId: event.ticketId },
      }
    case 'auth.signed_in':
      return {
        ...base,
        subjectType: 'session',
        subjectId: event.sessionId,
        summary: 'Signed in',
        metadata: {},
      }
    case 'auth.signed_out':
      return {
        ...base,
        subjectType: 'session',
        subjectId: event.sessionId,
        summary: 'Signed out',
        metadata: {},
      }
    default:
      return assertNever(event)
  }
}

function assertNever(value: never): never {
  throw new Error(`No audit mapping for event ${(value as { type: string }).type}`)
}
