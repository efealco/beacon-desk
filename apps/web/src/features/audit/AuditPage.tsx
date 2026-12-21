import { Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { useCurrentUser } from '../auth/session'
import { useMembers } from '../members/api'
import { isApiError } from '../../shared/api/api-error'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SelectField,
  Skeleton,
  Spinner,
} from '../../shared/ui'
import { useAuditEvents, type AuditEventDto } from './api'
import { ACTION_LABELS, actionLabel, relativeAge, subjectHref } from './labels'

const ACTION_OPTIONS = [
  { value: '', label: 'All actions' },
  ...Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label })),
]

/** Owners and admins: a filterable, paginated timeline of every state change in the workspace. */
export function AuditPage() {
  const me = useCurrentUser()
  const canRead = me.data?.role === 'owner' || me.data?.role === 'admin'
  const [action, setAction] = useState('')
  const [actorId, setActorId] = useState('')
  const trail = useAuditEvents(
    { action: action || undefined, actorId: actorId || undefined },
    canRead,
  )
  const members = useMembers(canRead)

  const names = useMemo(
    () => new Map((members.data ?? []).map((m) => [m.user.id, m.user.name] as const)),
    [members.data],
  )
  const actorOptions = [
    { value: '', label: 'Everyone' },
    ...(members.data ?? []).map((m) => ({ value: m.user.id, label: m.user.name })),
  ]

  if (me.isPending) return <Skeleton className="h-64 w-full" />
  if (!canRead) {
    return (
      <Card>
        <EmptyState
          title="Owners and admins only"
          description="Ask an owner or admin to review the audit log."
        />
      </Card>
    )
  }

  const events = trail.data?.pages.flatMap((page) => page.items) ?? []
  const loadError = trail.error ? errorText(trail.error) : null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit log"
        description="Every change in this workspace, newest first. Message bodies and secrets are never recorded."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Action"
          value={action}
          options={ACTION_OPTIONS}
          onChange={(e) => setAction(e.target.value)}
        />
        <SelectField
          label="Actor"
          value={actorId}
          options={actorOptions}
          onChange={(e) => setActorId(e.target.value)}
        />
      </div>

      {loadError ? (
        <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
          {loadError}
        </p>
      ) : null}

      {trail.isPending ? (
        <Card role="status" aria-label="Loading audit events" className="space-y-3 p-5">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      ) : events.length === 0 ? (
        <Card>
          <EmptyState
            title="No events yet"
            description="Changes will appear here as they happen."
          />
        </Card>
      ) : (
        <Card className="divide-y divide-border p-0">
          <ol aria-label="Audit events">
            {events.map((event) => (
              <AuditRow key={event.id} event={event} actorName={actorName(event, names)} />
            ))}
          </ol>
        </Card>
      )}

      {trail.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            variant="secondary"
            onClick={() => void trail.fetchNextPage()}
            disabled={trail.isFetchingNextPage}
          >
            {trail.isFetchingNextPage ? <Spinner label="" className="size-3.5" /> : null}
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function AuditRow({
  event,
  actorName,
}: {
  readonly event: AuditEventDto
  readonly actorName: string
}) {
  const href = subjectHref(event)
  return (
    <li className="flex gap-3 px-5 py-4">
      <Avatar name={actorName} size="sm" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">{actorName}</span>
          <Badge>{actionLabel(event.action)}</Badge>
          <time dateTime={event.occurredAt} className="text-xs text-fg-muted">
            {relativeAge(event.occurredAt)}
          </time>
        </div>
        <p className="text-sm text-fg-muted">{event.summary}</p>
        {href ? (
          <Link to={href} className="text-sm text-accent hover:underline">
            Open {event.subjectType.replace('_', ' ')}
          </Link>
        ) : null}
      </div>
    </li>
  )
}

function actorName(event: AuditEventDto, names: ReadonlyMap<string, string>): string {
  if (!event.actorId) return 'System'
  return names.get(event.actorId) ?? 'Former member'
}

function errorText(error: unknown): string {
  return isApiError(error) ? error.message : 'The audit log could not be loaded.'
}
