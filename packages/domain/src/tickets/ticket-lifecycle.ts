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
  return {
    ...ticket,
    status: to,
    resolvedAt: resolvedAtAfter(ticket, to, now),
    updatedAt: now,
  }
}

/** Resolving stamps the time; reopening a resolved ticket clears it. */
function resolvedAtAfter(ticket: Ticket, to: TicketStatus, now: Date): Date | null {
  if (to === 'resolved') return now
  if (ticket.status === 'resolved' && to === 'open') return null
  return ticket.resolvedAt
}

/**
 * A staff member replied publicly. The first such reply sets `firstResponseAt` once, and a
 * `new` ticket moves to `open` because someone is now working on it.
 */
export function recordStaffReply(ticket: Ticket, now: Date): Ticket {
  assertAcceptsReplies(ticket)
  const started = ticket.status === 'new' ? changeStatus(ticket, 'open', now) : ticket
  return {
    ...started,
    firstResponseAt: ticket.firstResponseAt ?? now,
    updatedAt: now,
  }
}

/** A requester replied. A reply on a resolved ticket reopens it; a closed ticket rejects it. */
export function recordRequesterReply(ticket: Ticket, now: Date): Ticket {
  assertAcceptsReplies(ticket)
  const reopened = ticket.status === 'resolved' ? changeStatus(ticket, 'open', now) : ticket
  return { ...reopened, updatedAt: now }
}

function assertAcceptsReplies(ticket: Ticket): void {
  if (ticket.status === 'closed') {
    throw validationError('ticket.closed', 'A closed ticket cannot receive public replies.', {
      status: ticket.status,
    })
  }
}
