import { validationError } from '../shared/errors'
import type { Ticket, TicketStatus } from './ticket'

/**
 * Allowed status transitions. `closed` is terminal; a resolved ticket can be reopened.
 */
const TRANSITIONS: Readonly<Record<TicketStatus, readonly TicketStatus[]>> = {
  new: ['open', 'pending', 'resolved', 'closed'],
  open: ['pending', 'resolved', 'closed'],
  pending: ['open', 'resolved', 'closed'],
  resolved: ['open', 'closed'],
  closed: [],
}

export const canTransition = (from: TicketStatus, to: TicketStatus): boolean =>
  TRANSITIONS[from].includes(to)

export function changeStatus(ticket: Ticket, to: TicketStatus, now: Date): Ticket {
  if (ticket.status === to) return ticket
  if (!canTransition(ticket.status, to)) {
    throw validationError(
      'ticket.invalid_transition',
      `A ${ticket.status} ticket cannot move to ${to}.`,
      { from: ticket.status, to },
    )
  }
  return { ...ticket, status: to, updatedAt: now }
}
