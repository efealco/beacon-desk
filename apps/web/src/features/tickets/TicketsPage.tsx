import { useState } from 'react'
import { Button } from '../../shared/ui'
import { useTickets, type TicketDto } from './api'
import { CreateTicketForm } from './CreateTicketForm'
import { TicketPriorityBadge, TicketStatusBadge } from './TicketBadges'

const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

function age(iso: string): string {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000)
  if (Math.abs(minutes) < 60) return relativeTime.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 48) return relativeTime.format(hours, 'hour')
  return relativeTime.format(Math.round(hours / 24), 'day')
}

export function TicketsPage() {
  const tickets = useTickets()
  const [composing, setComposing] = useState(false)

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Tickets</h1>
          <p className="text-sm text-fg-muted">Newest first.</p>
        </div>
        <Button onClick={() => setComposing((open) => !open)}>
          {composing ? 'Cancel' : 'New ticket'}
        </Button>
      </header>

      {composing ? (
        <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
          <CreateTicketForm onCreated={() => setComposing(false)} />
        </section>
      ) : null}

      {tickets.isPending ? <p className="text-sm text-fg-muted">Loading tickets…</p> : null}
      {tickets.error ? (
        <p role="alert" className="text-sm text-danger">
          {tickets.error.message}
        </p>
      ) : null}
      {tickets.data ? <TicketTable tickets={tickets.data.items} /> : null}
    </div>
  )
}

function TicketTable({ tickets }: { tickets: readonly TicketDto[] }) {
  if (tickets.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-fg-muted">
        No tickets yet.
      </p>
    )
  }
  return (
    <ul
      aria-label="Tickets"
      className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface"
    >
      {tickets.map((ticket) => (
        <li key={ticket.id} className="flex items-center gap-4 px-5 py-4 hover:bg-surface-hover">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{ticket.subject}</p>
            <p className="truncate text-xs text-fg-muted">{ticket.description}</p>
          </div>
          <TicketPriorityBadge priority={ticket.priority} />
          <TicketStatusBadge status={ticket.status} />
          <time dateTime={ticket.createdAt} className="w-24 text-right text-xs text-fg-subtle">
            {age(ticket.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  )
}
