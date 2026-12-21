import { useParams } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { useCurrentUser } from '../auth/session'
import { useMembers } from '../members/api'
import {
  Avatar,
  Badge,
  Button,
  Card,
  SelectField,
  Skeleton,
  Tabs,
  TextAreaField,
  cn,
  useToast,
} from '../../shared/ui'
import { TICKET_PRIORITIES, TICKET_STATUSES } from '@beacon/domain'
import {
  useAddTicketMessage,
  useTicket,
  useTicketMessages,
  useUpdateTicket,
  type TicketDto,
  type TicketMessageDto,
} from './api'
import { PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { resolveAuthorName } from './authors'
import { TicketDetailExtensions } from './TicketDetailExtensions'
import { TicketPriorityBadge, TicketStatusBadge } from './TicketBadges'

const timestamp = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export function TicketDetailPage() {
  const { ticketId } = useParams({ from: '/app/authenticated/tickets/$ticketId' })
  const ticket = useTicket(ticketId)
  const messages = useTicketMessages(ticketId)
  const me = useCurrentUser()
  const isStaff = me.data !== undefined && me.data.role !== 'requester'
  const members = useMembers(isStaff)
  const memberNames = new Map((members.data ?? []).map((m) => [m.user.id, m.user.name]))
  const authorNames = (authorId: string) =>
    resolveAuthorName({
      authorId,
      requesterId: ticket.data?.requesterId ?? '',
      selfId: me.data?.user.id,
      selfName: me.data?.user.name,
      memberNames,
    })
  const requesterName = authorNames(ticket.data?.requesterId ?? '')

  if (ticket.error) {
    return (
      <Card className="p-5">
        <p role="alert" className="text-sm text-danger">
          {ticket.error.message}
        </p>
      </Card>
    )
  }
  if (!ticket.data) return <DetailSkeleton />

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0 space-y-6">
        <header className="space-y-3">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            {ticket.data.subject}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <TicketStatusBadge status={ticket.data.status} />
            <TicketPriorityBadge priority={ticket.data.priority} />
          </div>
        </header>

        <Timeline
          messages={messages.data?.items}
          loading={messages.isPending}
          ticket={ticket.data}
          authorNames={authorNames}
          requesterName={requesterName}
        />

        <Composer ticketId={ticketId} isStaff={isStaff} />
      </div>

      <aside aria-label="Ticket details" className="space-y-5 lg:sticky lg:top-8 lg:self-start">
        <SidePanel ticket={ticket.data} isStaff={isStaff} />
        <TicketDetailExtensions ticket={ticket.data} />
      </aside>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div role="status" aria-label="Loading ticket" className="space-y-4">
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}

function Timeline({
  messages,
  loading,
  ticket,
  authorNames,
  requesterName,
}: {
  messages: readonly TicketMessageDto[] | undefined
  loading: boolean
  ticket: TicketDto
  authorNames: (authorId: string) => string
  requesterName: string
}) {
  if (loading || !messages) return <DetailSkeleton />
  return (
    <section aria-label="Conversation" className="space-y-3">
      <ol className="space-y-3">
        <li>
          <Card className="p-4">
            <Author name={requesterName} />
            <p className="mt-1 text-xs text-fg-subtle">
              Opened {timestamp.format(new Date(ticket.createdAt))}
            </p>
            <p className="mt-2 text-sm whitespace-pre-wrap">{ticket.description}</p>
          </Card>
        </li>
        {messages.map((message) => {
          const isNote = message.visibility === 'internal'
          return (
            <li
              key={message.id}
              className={cn(
                'rounded-xl border p-4',
                isNote
                  ? 'border-dashed border-warning/60 bg-warning/5'
                  : 'border-border bg-surface-raised',
              )}
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-fg-subtle">
                <Author name={authorNames(message.authorId)} />
                <Badge tone={isNote ? 'warning' : 'neutral'}>
                  {isNote ? 'Internal note' : 'Reply'}
                </Badge>
                <time dateTime={message.createdAt}>
                  {timestamp.format(new Date(message.createdAt))}
                </time>
              </div>
              <p className="mt-2 text-sm whitespace-pre-wrap">{message.body}</p>
            </li>
          )
        })}
      </ol>
      {messages.length === 0 ? <p className="text-sm text-fg-muted">No replies yet.</p> : null}
    </section>
  )
}

/** The avatar and name of a message author. The initials are decorative; the name is text. */
function Author({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-medium text-fg">
      <Avatar name={name} size="sm" />
      <span>{name}</span>
    </span>
  )
}

function Composer({ ticketId, isStaff }: { ticketId: string; isStaff: boolean }) {
  const reply = <MessageForm ticketId={ticketId} visibility="public" label="Reply" />
  const note = <MessageForm ticketId={ticketId} visibility="internal" label="Internal note" />
  return (
    <section aria-label="Composer">
      {isStaff ? (
        <Tabs
          label="Message type"
          items={[
            { id: 'reply', label: 'Reply', content: reply },
            { id: 'note', label: 'Internal note', content: note },
          ]}
        />
      ) : (
        reply
      )}
    </section>
  )
}

function MessageForm({
  ticketId,
  visibility,
  label,
}: {
  ticketId: string
  visibility: 'public' | 'internal'
  label: string
}) {
  const add = useAddTicketMessage(ticketId)
  const toast = useToast()
  const [body, setBody] = useState('')

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    add.mutate(
      { body, visibility },
      {
        onSuccess: () => {
          setBody('')
          toast.toast({
            title: visibility === 'internal' ? 'Note saved' : 'Reply sent',
            tone: 'success',
          })
        },
        onError: (error) =>
          toast.toast({ title: 'Could not send', description: error.message, tone: 'danger' }),
      },
    )
  }

  return (
    <form onSubmit={onSubmit} aria-label={label} className="space-y-3 pt-4">
      <TextAreaField
        label={visibility === 'internal' ? 'Internal note (staff only)' : 'Reply to the requester'}
        required
        minLength={1}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={add.isPending || body.trim() === ''}>
          {add.isPending ? 'Sending…' : label}
        </Button>
      </div>
    </form>
  )
}

function SidePanel({ ticket, isStaff }: { ticket: TicketDto; isStaff: boolean }) {
  const members = useMembers(isStaff)
  const requester = members.data?.find((m) => m.user.id === ticket.requesterId)?.user
  return (
    <Card className="space-y-5 p-5">
      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">Requester</p>
        <p className="text-sm font-medium">{requester?.name ?? 'Requester'}</p>
        {requester ? <p className="text-xs text-fg-muted">{requester.email}</p> : null}
      </div>
      {isStaff ? <StaffControls ticket={ticket} /> : null}
      <dl className="space-y-3 text-sm">
        <Stat label="Created" value={ticket.createdAt} />
        <Stat label="First response" value={ticket.firstResponseAt} />
        <Stat label="Resolved" value={ticket.resolvedAt} />
      </dl>
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-fg-muted">{label}</dt>
      <dd className="text-right">
        {value ? <time dateTime={value}>{timestamp.format(new Date(value))}</time> : '—'}
      </dd>
    </div>
  )
}

function StaffControls({ ticket }: { ticket: TicketDto }) {
  const update = useUpdateTicket(ticket.id)
  const members = useMembers()
  const toast = useToast()

  const change = (changes: Parameters<typeof update.mutate>[0]) =>
    update.mutate(changes, {
      onError: (error) =>
        toast.toast({ title: 'Change not saved', description: error.message, tone: 'danger' }),
    })

  return (
    <div className="space-y-4">
      <SelectField
        label="Status"
        value={ticket.status}
        onChange={(event) => change({ status: event.target.value as TicketDto['status'] })}
        options={TICKET_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
      />
      <SelectField
        label="Priority"
        value={ticket.priority}
        onChange={(event) => change({ priority: event.target.value as TicketDto['priority'] })}
        options={TICKET_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
      />
      <SelectField
        label="Assignee"
        value={ticket.assigneeId ?? ''}
        onChange={(event) => change({ assigneeId: event.target.value || null })}
        options={[
          { value: '', label: 'Unassigned' },
          ...(members.data ?? []).map((m) => ({ value: m.user.id, label: m.user.name })),
        ]}
      />
    </div>
  )
}
