import { slaStatus, type Ticket, type TicketSla } from '@beacon/domain'
import type { SlaPolicyTable } from './ports'

/** A ticket as returned to callers: the stored entity plus its derived SLA state. */
export type TicketWithSla = Ticket & { readonly sla: TicketSla }

/** Adds the SLA state computed with the ticket's priority policy. Nothing is stored. */
export function withSla(ticket: Ticket, policies: SlaPolicyTable, now: Date): TicketWithSla {
  return { ...ticket, sla: slaStatus(ticket, policies[ticket.priority], now) }
}
