import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useCurrentUser } from '../auth/session'
import { useTickets } from '../tickets/api'
import {
  Button,
  EmptyState,
  PageHeader,
  SelectField,
  Skeleton,
  SparklesIcon,
} from '../../shared/ui'
import { AiKeyDialog } from './AiKeyDialog'
import { AiSuggestionsPanel } from './AiSuggestionsPanel'
import { AiUsageCard } from './AiUsageCard'
import { aiKeys } from './api'

/**
 * Staff workbench for AI assistance: pick a ticket, request triage or a draft, and decide.
 * Requesters see a notice instead, because the API refuses them.
 */
export function AiPage() {
  const me = useCurrentUser()
  const tickets = useTickets()
  const queryClient = useQueryClient()
  const [ticketId, setTicketId] = useState('')
  const [keyOpen, setKeyOpen] = useState(false)
  const role = me.data?.role

  if (me.isPending) return <Skeleton className="h-64 w-full" />
  if (role === 'requester') {
    return (
      <EmptyState
        icon={<SparklesIcon className="size-6" />}
        title="AI assistance is for staff"
        description="Ask your support team for help. They can use AI to answer you faster."
      />
    )
  }

  const options = [
    { value: '', label: 'Choose a ticket' },
    ...(tickets.data?.items ?? []).map((ticket) => ({ value: ticket.id, label: ticket.subject })),
  ]

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI assistant"
        description="Suggestions wait for a person to accept them. Nothing changes on a ticket until then."
        actions={
          <Button variant="secondary" onClick={() => setKeyOpen(true)}>
            AI provider
          </Button>
        }
      />
      <SelectField
        label="Ticket"
        value={ticketId}
        options={options}
        onChange={(event) => setTicketId(event.target.value)}
      />
      {ticketId ? (
        <AiSuggestionsPanel key={ticketId} ticketId={ticketId} />
      ) : (
        <p className="text-sm text-fg-subtle">Choose a ticket to see or request AI suggestions.</p>
      )}
      <AiUsageCard enabled={role === 'owner' || role === 'admin'} />
      <AiKeyDialog
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        onChanged={() => void queryClient.invalidateQueries({ queryKey: aiKeys.status() })}
      />
    </div>
  )
}
