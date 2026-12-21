import type { UserId } from '../shared/ids'
import type { Ticket, TicketPriority } from './ticket'

/** Assigns the ticket to a user, or unassigns it with `null`. Unchanged values return the same ticket. */
export function assignTicket(ticket: Ticket, assigneeId: UserId | null, now: Date): Ticket {
  if (ticket.assigneeId === assigneeId) return ticket
  return { ...ticket, assigneeId, updatedAt: now }
}

/** Sets the triage priority. Unchanged values return the same ticket. */
export function changePriority(ticket: Ticket, priority: TicketPriority, now: Date): Ticket {
  if (ticket.priority === priority) return ticket
  return { ...ticket, priority, updatedAt: now }
}
