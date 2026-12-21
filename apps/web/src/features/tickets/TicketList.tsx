import { Link } from '@tanstack/react-router'
import { Card, EmptyState, Skeleton, TicketIcon, cn } from '../../shared/ui'
import type { TicketDto } from './api'
import { SlaBadge } from '../sla'
import { TicketPriorityBadge, TicketStatusBadge } from './TicketBadges'

const relativeTime = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

function age(iso: string): string {
  const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000)
  if (Math.abs(minutes) < 60) return relativeTime.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 48) return relativeTime.format(hours, 'hour')
  return relativeTime.format(Math.round(hours / 24), 'day')
}

export function TicketsSkeleton() {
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

export function TicketTable({
  tickets,
  activeIndex,
  onActivate,
  isRequester,
  filtered,
}: {
  tickets: readonly TicketDto[]
  activeIndex: number
  onActivate: (index: number) => void
  isRequester: boolean
  filtered: boolean
}) {
  if (tickets.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<TicketIcon className="size-5" />}
          title={filtered ? 'No tickets match these filters' : 'No tickets yet'}
          description={
            filtered
              ? 'Try another view, or clear the filters and search.'
              : isRequester
                ? 'Your requests will show up here once you open one.'
                : 'Tickets you can see will show up here as soon as they are created.'
          }
        />
      </Card>
    )
  }
  return (
    <Card className="overflow-hidden">
      <ul aria-label="Tickets" className="divide-y divide-border">
        {tickets.map((ticket, index) => (
          <TicketRow
            key={ticket.id}
            ticket={ticket}
            active={index === activeIndex}
            onFocus={() => onActivate(index)}
          />
        ))}
      </ul>
    </Card>
  )
}

function TicketRow({
  ticket,
  active,
  onFocus,
}: {
  ticket: TicketDto
  active: boolean
  onFocus: () => void
}) {
  return (
    <li
      data-active={active || undefined}
      className={cn(
        'flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-hover',
        active && 'bg-accent-subtle/60',
      )}
    >
      <div className="min-w-0 flex-1">
        <Link
          to="/tickets/$ticketId"
          params={{ ticketId: ticket.id }}
          onFocus={onFocus}
          className="block truncate rounded text-sm font-medium hover:underline"
        >
          {ticket.subject}
        </Link>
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
