import { useState } from 'react'
import { Badge, Button, TextAreaField, type Tone } from '../../shared/ui'
import { BASE_PATH } from '../../runtime/backend'
import type { AiSuggestionDto } from './api'

type TriagePayload = Extract<AiSuggestionDto['payload'], { category: string }>
type ReplyPayload = Extract<AiSuggestionDto['payload'], { citations: unknown }>
type FailedPayload = Extract<AiSuggestionDto['payload'], { error: string }>

/** Narrows the wire union by its distinguishing fields, without casts. */
const asTriage = (payload: AiSuggestionDto['payload']): TriagePayload | null =>
  'category' in payload ? payload : null
const asReply = (payload: AiSuggestionDto['payload']): ReplyPayload | null =>
  'citations' in payload ? payload : null
const asFailed = (payload: AiSuggestionDto['payload']): FailedPayload | null =>
  'error' in payload ? payload : null

const STATUS_TONE: Record<AiSuggestionDto['status'], Tone> = {
  pending: 'info',
  accepted: 'success',
  rejected: 'neutral',
  failed: 'danger',
}

/** Both kinds share one header: what it is, where it came from and where it stands. */
export function SuggestionHeader({ suggestion }: { suggestion: AiSuggestionDto }) {
  const title = suggestion.kind === 'triage' ? 'Triage' : 'Reply draft'
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h3 className="text-sm font-semibold text-fg">{title}</h3>
      <Badge tone={suggestion.provider === 'demo' ? 'warning' : 'info'}>
        {suggestion.provider === 'demo' ? 'Demo AI' : 'Claude'}
      </Badge>
      <Badge tone={STATUS_TONE[suggestion.status]}>{suggestion.status}</Badge>
    </div>
  )
}

export function TriageCard({
  suggestion,
  busy,
  onAccept,
  onReject,
}: {
  suggestion: AiSuggestionDto
  busy: boolean
  onAccept: () => void
  onReject: () => void
}) {
  const payload = asTriage(suggestion.payload)
  if (!payload) return <FailedCard suggestion={suggestion} />
  return (
    <article aria-label="Triage suggestion" className="space-y-3">
      <SuggestionHeader suggestion={suggestion} />
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-fg-subtle">Category</dt>
        <dd className="capitalize">{payload.category.replace('_', ' ')}</dd>
        <dt className="text-fg-subtle">Suggested priority</dt>
        <dd className="capitalize">{payload.suggestedPriority}</dd>
        <dt className="text-fg-subtle">Sentiment</dt>
        <dd className="capitalize">{payload.sentiment}</dd>
      </dl>
      <p className="text-sm text-fg">{payload.summary}</p>
      {suggestion.status === 'pending' ? (
        <Decision busy={busy} acceptLabel="Set priority" onAccept={onAccept} onReject={onReject} />
      ) : null}
    </article>
  )
}

export function ReplyCard({
  suggestion,
  busy,
  onAccept,
  onReject,
}: {
  suggestion: AiSuggestionDto
  busy: boolean
  onAccept: (body: string) => void
  onReject: () => void
}) {
  const payload = asReply(suggestion.payload)
  const [body, setBody] = useState(payload?.body ?? '')
  if (!payload) return <FailedCard suggestion={suggestion} />
  const pending = suggestion.status === 'pending'
  return (
    <article aria-label="Reply draft" className="space-y-3">
      <SuggestionHeader suggestion={suggestion} />
      {pending ? (
        <TextAreaField
          label="Reply to the customer"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      ) : (
        <p className="whitespace-pre-line text-sm text-fg">{payload.body}</p>
      )}
      {payload.citations.length > 0 ? (
        <div className="space-y-1 text-sm">
          <p className="text-fg-subtle">Based on</p>
          <ul className="list-disc space-y-1 pl-5">
            {payload.citations.map((citation) => (
              <li key={citation.articleId}>
                <a
                  className="text-accent underline-offset-2 hover:underline"
                  href={`${BASE_PATH}knowledge/${citation.articleId}`}
                >
                  {citation.title}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {pending ? (
        <Decision
          busy={busy}
          acceptLabel={body === payload.body ? 'Post reply' : 'Post edited reply'}
          acceptDisabled={body.trim().length === 0}
          onAccept={() => onAccept(body)}
          onReject={onReject}
        />
      ) : null}
    </article>
  )
}

export function FailedCard({ suggestion }: { suggestion: AiSuggestionDto }) {
  const payload = asFailed(suggestion.payload)
  return (
    <article aria-label="Failed AI suggestion" className="space-y-2">
      <SuggestionHeader suggestion={suggestion} />
      <p role="status" className="text-sm text-fg-muted">
        No suggestion was produced{payload ? `: ${payload.message}` : '.'}
      </p>
    </article>
  )
}

/** Renders the card that matches the suggestion's status and kind. */
export function SuggestionCard({
  suggestion,
  busy,
  onAccept,
  onReject,
}: {
  suggestion: AiSuggestionDto
  busy: boolean
  onAccept: (body?: string) => void
  onReject: () => void
}) {
  if (suggestion.status === 'failed') return <FailedCard suggestion={suggestion} />
  if (suggestion.kind === 'triage') {
    return (
      <TriageCard
        suggestion={suggestion}
        busy={busy}
        onAccept={() => onAccept()}
        onReject={onReject}
      />
    )
  }
  return (
    <ReplyCard
      suggestion={suggestion}
      busy={busy}
      onAccept={(body) => onAccept(body)}
      onReject={onReject}
    />
  )
}

function Decision({
  busy,
  acceptLabel,
  acceptDisabled = false,
  onAccept,
  onReject,
}: {
  busy: boolean
  acceptLabel: string
  acceptDisabled?: boolean
  onAccept: () => void
  onReject: () => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={onAccept} disabled={busy || acceptDisabled}>
        {acceptLabel}
      </Button>
      <Button variant="secondary" onClick={onReject} disabled={busy}>
        Reject
      </Button>
    </div>
  )
}
