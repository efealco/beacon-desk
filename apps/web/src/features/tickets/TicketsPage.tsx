import { useState } from 'react'
import {
  Card,
  Dialog,
  EmptyState,
  PageHeader,
  PlusIcon,
  Button,
  Skeleton,
  TicketIcon,
  useToast,
} from '../../shared/ui'
import { useTickets, type TicketDto } from './api'
import { CreateTicketForm } from './CreateTicketForm'
import { TicketPriorityBadge, TicketStatusBadge } from './TicketBadges'
import { SlaBadge } from '../sla'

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
  const toast = useToast()
  const [composing, setComposing] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tickets"
        description="Newest first."
        actions={
          <Button onClick={() => setComposing(true)}>
            <PlusIcon className="size-4" />
            New ticket
          </Button>
        }
      />

      <Dialog
        open={composing}
        onClose={() => setComposing(false)}
        title="New ticket"
        description="Describe the problem. It lands in the queue for triage."
      >
        <CreateTicketForm
          onCreated={() => {
            setComposing(false)
            toast.toast({ title: 'Ticket created', tone: 'success' })
          }}
          onCancel={() => setComposing(false)}
        />
      </Dialog>

      {tickets.isPending ? <TicketsSkeleton /> : null}
      {tickets.error ? (
        <Card className="p-5">
          <p role="alert" className="text-sm text-danger">
            {tickets.error.message}
          </p>
        </Card>
      ) : null}
      {tickets.data ? <TicketTable tickets={tickets.data.items} /> : null}
    </div>
  )
}

function TicketsSkeleton() {
  return (
    <Card
      role="status"
      aria-label="Loading tickets"
      className="divide-y divide-border overflow-hidden"
    >
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center gap-4 px-5 py-4">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="hidden h-5 w-16 sm:block" />
          <Skeleton className="h-5 w-16" />
        </div>
      ))}
    </Card>
  )
}

function TicketTable({ tickets }: { tickets: readonly TicketDto[] }) {
  if (tickets.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<TicketIcon className="size-5" />}
          title="No tickets yet"
          description="Tickets you can see will show up here as soon as they are created."
        />
      </Card>
    )
  }
  return (
    <Card className="overflow-hidden">
      <ul aria-label="Tickets" className="divide-y divide-border">
        {tickets.map((ticket) => (
          <TicketRow key={ticket.id} ticket={ticket} />
        ))}
      </ul>
    </Card>
  )
}

function TicketRow({ ticket }: { ticket: TicketDto }) {
  return (
    <li className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-hover">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{ticket.subject}</p>
        <p className="truncate text-xs text-fg-muted">{ticket.description}</p>
      </div>
      <div className="hidden items-center gap-2 sm:flex">
        <TicketPriorityBadge priority={ticket.priority} />
      </div>
      <TicketStatusBadge status={ticket.status} />
      <SlaBadge sla={ticket.sla} />
      <time
        dateTime={ticket.createdAt}
        className="hidden w-24 text-right text-xs text-fg-subtle md:block"
      >
        {age(ticket.createdAt)}
      </time>
    </li>
  )
}
