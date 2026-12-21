import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, Card, PageHeader, TextAreaField, TextField, useToast } from '../../shared/ui'
import { useArticles } from '../knowledge/api'
import { SnippetText } from '../knowledge/SnippetText'
import { buildSuggestionQuery } from '../knowledge/suggest-query'
import { useCreateTicket } from './api'

const SUGGEST_DEBOUNCE_MS = 400

/** Requesters describe their problem; matching published articles are suggested before they submit. */
export function NewRequestPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const create = useCreateTicket()
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [suggestQuery, setSuggestQuery] = useState<string | undefined>(undefined)

  useEffect(() => {
    const trimmed = subject.trim()
    const timer = window.setTimeout(
      () => setSuggestQuery(buildSuggestionQuery(trimmed)),
      SUGGEST_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [subject])

  const suggestions = useArticles(suggestQuery)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate(
      { subject, description },
      {
        onSuccess: (ticket) => {
          toast.toast({ title: 'Request sent', tone: 'success' })
          void navigate({ to: '/tickets/$ticketId', params: { ticketId: ticket.id } })
        },
        onError: (error) =>
          toast.toast({ title: 'Request not sent', description: error.message, tone: 'danger' }),
      },
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-6">
        <PageHeader
          title="New request"
          description="Tell us what is going on. We reply in this thread."
        />
        <form onSubmit={onSubmit} aria-label="New request" className="space-y-5">
          <TextField
            label="Subject"
            required
            minLength={3}
            maxLength={200}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
          <TextAreaField
            label="Details"
            required
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Link
              to="/tickets"
              className="inline-flex items-center rounded-lg px-3.5 py-2 text-sm font-medium text-fg-muted hover:bg-surface-hover"
            >
              Cancel
            </Link>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Sending…' : 'Send request'}
            </Button>
          </div>
        </form>
      </div>

      <aside aria-labelledby="suggestions-heading" className="space-y-3">
        <h2 id="suggestions-heading" className="text-sm font-semibold">
          These articles may answer your question
        </h2>
        {suggestQuery === undefined ? (
          <p className="text-sm text-fg-muted">
            Start typing a subject to see matching help articles.
          </p>
        ) : suggestions.data && suggestions.data.items.length > 0 ? (
          <ul aria-label="Suggested articles" className="space-y-2">
            {suggestions.data.items.slice(0, 5).map((article) => (
              <li key={article.id}>
                <Card className="p-3">
                  <Link
                    to="/knowledge/$articleId"
                    params={{ articleId: article.id }}
                    className="text-sm font-medium hover:underline"
                  >
                    {article.title}
                  </Link>
                  {article.snippet ? (
                    <p className="mt-1 text-xs text-fg-muted">
                      <SnippetText snippet={article.snippet} />
                    </p>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-fg-muted">
            No matching articles. Send your request and we will help.
          </p>
        )}
      </aside>
    </div>
  )
}
