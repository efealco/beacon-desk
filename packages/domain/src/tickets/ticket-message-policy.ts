import { can } from '../identity/permissions'
import type { Actor } from '../identity/actor'
import { forbidden } from '../shared/errors'
import type { TicketMessage, TicketMessageVisibility } from './ticket-message'

/**
 * Internal notes are visible only to staff, and never across organizations. Requesters
 * never see them, even on their own tickets.
 */
export function canReadMessage(actor: Actor, message: TicketMessage): boolean {
  if (message.organizationId !== actor.organizationId) return false
  return message.visibility === 'public' || can(actor, 'ticket:internal-note')
}

/** Public replies are allowed for anyone who can read the ticket; internal notes need staff permission. */
export function assertCanPostMessage(actor: Actor, visibility: TicketMessageVisibility): void {
  if (visibility === 'internal' && !can(actor, 'ticket:internal-note')) {
    throw forbidden('permission.ticket:internal-note', 'Only staff can add internal notes.')
  }
}
