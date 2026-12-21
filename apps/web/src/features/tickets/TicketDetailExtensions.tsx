import { AiSuggestionsPanel } from '../ai'
import { useCurrentUser } from '../auth/session'
import { SlaTimers } from '../sla'
import type { TicketDto } from './api'

/**
 * Panels other features provide for the ticket side panel: SLA timers and AI suggestions.
 * Keep this file the only place in the tickets feature that knows about those panels.
 * Requesters see neither: SLA targets and AI suggestions are internal to the support team.
 */
export function TicketDetailExtensions({ ticket }: { readonly ticket: TicketDto }) {
  const me = useCurrentUser()
  if (me.data === undefined || me.data.role === 'requester') return null
  return (
    <>
      <SlaTimers ticket={ticket} />
      <AiSuggestionsPanel ticketId={ticket.id} />
    </>
  )
}
