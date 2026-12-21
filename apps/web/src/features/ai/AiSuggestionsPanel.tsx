import { isApiError } from '../../shared/api/api-error'
import { Button, Skeleton, useToast } from '../../shared/ui'
import { useAiStatus, useDecideSuggestion, useRequestSuggestion, useSuggestions } from './api'
import { SuggestionCard } from './SuggestionCards'

/**
 * AI suggestions for one ticket: request triage or a reply draft, then accept, edit and
 * accept, or reject. Nothing changes on the ticket until a human accepts (ADR 0006).
 * Staff only: the server refuses requesters.
 */
export function AiSuggestionsPanel({ ticketId }: { ticketId: string }) {
  const status = useAiStatus()
  const suggestions = useSuggestions(ticketId)
  const triage = useRequestSuggestion(ticketId, 'triage')
  const draft = useRequestSuggestion(ticketId, 'draft')
  const decide = useDecideSuggestion(ticketId)
  const toast = useToast()
  const busy = decide.accept.isPending || decide.reject.isPending
  const requestError = triage.error ?? draft.error ?? decide.accept.error ?? decide.reject.error

  const onAccept = (suggestionId: string, body?: string) =>
    decide.accept.mutate(
      { id: suggestionId, ...(body === undefined ? {} : { body }) },
      { onSuccess: () => toast.toast({ title: 'Suggestion applied', tone: 'success' }) },
    )

  return (
    <section aria-labelledby="ai-panel-title" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ai-panel-title" className="text-base font-semibold text-fg">
          AI assistance
          {status.data ? (
            <span className="ml-2 text-xs font-normal text-fg-subtle">
              {status.data.provider === 'demo' ? 'Demo mode' : `Model ${status.data.model}`}
            </span>
          ) : null}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => triage.mutate()} disabled={triage.isPending}>
            {triage.isPending ? 'Classifying…' : 'Suggest triage'}
          </Button>
          <Button variant="secondary" onClick={() => draft.mutate()} disabled={draft.isPending}>
            {draft.isPending ? 'Drafting…' : 'Draft reply'}
          </Button>
        </div>
      </div>

      {requestError ? (
        <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
          {isApiError(requestError) ? requestError.message : 'The AI request failed.'}
        </p>
      ) : null}

      {suggestions.isPending ? <Skeleton className="h-24 w-full" /> : null}
      {suggestions.data && suggestions.data.items.length === 0 ? (
        <p className="text-sm text-fg-subtle">No suggestions yet for this ticket.</p>
      ) : null}
      <ol className="space-y-4" aria-label="AI suggestions">
        {suggestions.data?.items.map((suggestion) => (
          <li
            key={suggestion.id}
            className="rounded-xl border border-border bg-surface p-4 shadow-sm"
          >
            <SuggestionCard
              suggestion={suggestion}
              busy={busy}
              onAccept={(body) => onAccept(suggestion.id, body)}
              onReject={() => decide.reject.mutate(suggestion.id)}
            />
          </li>
        ))}
      </ol>
    </section>
  )
}
