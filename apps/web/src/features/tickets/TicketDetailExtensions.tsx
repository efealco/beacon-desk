import type { TicketDto } from './api'

/**
 * Mount point for panels that other work packages provide (SLA timers, AI suggestions).
 * The integrator adds `<SlaTimers ticket={ticket} />` and `<AiSuggestionsPanel ticketId={ticket.id} />`
 * here. Keep this file the only place that knows about those panels.
 */
export function TicketDetailExtensions({ ticket: _ticket }: { readonly ticket: TicketDto }) {
  // TODO(integrator): mount SlaTimers (features/sla) and AiSuggestionsPanel (features/ai) here.
  return null
}
