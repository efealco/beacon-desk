import { can } from '../identity/permissions'
import type { Actor } from '../identity/actor'
import type { Ticket } from './ticket'

/** Resource-level read rule: staff see every ticket in their org, requesters only their own. */
export function canReadTicket(actor: Actor, ticket: Ticket): boolean {
  if (ticket.organizationId !== actor.organizationId) return false
  if (can(actor, 'ticket:read-all')) return true
  return can(actor, 'ticket:read') && ticket.requesterId === actor.userId
}
