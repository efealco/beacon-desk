import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCurrentUser } from '../auth/session'
import {
  Button,
  Card,
  Dialog,
  Kbd,
  PageHeader,
  PlusIcon,
  SelectField,
  TextField,
  cn,
  useToast,
} from '../../shared/ui'
import { useTickets } from './api'
import { TicketTable, TicketsSkeleton } from './TicketList'
import { CreateTicketForm } from './CreateTicketForm'
import {
  SAVED_VIEWS,
  VIEW_LABELS,
  appliesClientOnlyOpenFilter,
  isOpenStatus,
  toTicketListFilters,
  type InboxSearch,
  type SavedView,
} from './inbox-search'
import { PRIORITY_LABELS, STATUS_LABELS } from './labels'
import { useInboxKeyboard, type InboxKeyAction } from './use-inbox-keyboard'
import { TICKET_PRIORITIES, TICKET_STATUSES } from '@beacon/domain'

const SEARCH_DEBOUNCE_MS = 300

export function TicketsPage() {
  const search = useSearch({ from: '/app/authenticated/tickets' })
  const navigate = useNavigate({ from: '/tickets' })
  const me = useCurrentUser()
  const isRequester = me.data?.role === 'requester'
  const toast = useToast()
  const [composing, setComposing] = useState(false)
  const searchWrap = useRef<HTMLDivElement>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [query, setQuery] = useState(search.q ?? '')

  const setSearch = useCallback(
    (next: InboxSearch) => {
      void navigate({ search: next, replace: true })
    },
    [navigate],
  )

  // Debounced search box: the URL is the source of truth, the input is local state.
  useEffect(() => {
    const trimmed = query.trim()
    if ((search.q ?? '') === trimmed) return
    const timer = window.setTimeout(
      () => setSearch({ ...search, q: trimmed || undefined }),
      SEARCH_DEBOUNCE_MS,
    )
    return () => window.clearTimeout(timer)
    // Only the typed text drives this; `search` is read at fire time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const filters = toTicketListFilters(search)
  const tickets = useTickets(filters)
  const visible = useMemo(() => {
    const items = tickets.data?.items ?? []
    return appliesClientOnlyOpenFilter(search) ? items.filter((t) => isOpenStatus(t.status)) : items
  }, [tickets.data, search])

  // The cursor can sit past the end after a filter change; clamp it when reading.
  const active = Math.min(activeIndex, Math.max(visible.length - 1, 0))

  const onAction = useCallback(
    (action: InboxKeyAction) => {
      if (action.type === 'move') setActiveIndex(action.index)
      if (action.type === 'focus-search') searchWrap.current?.querySelector('input')?.focus()
      if (action.type === 'compose' && !isRequester) setComposing(true)
      if (action.type === 'open') {
        const ticket = visible[active]
        if (ticket) void navigate({ to: '/tickets/$ticketId', params: { ticketId: ticket.id } })
      }
    },
    [active, isRequester, navigate, visible],
  )
  useInboxKeyboard({ activeIndex: active, count: visible.length, onAction })

  return (
    <div className="space-y-6">
      <PageHeader
        title={isRequester ? 'My requests' : 'Inbox'}
        description={
          isRequester
            ? 'Requests you have opened. Reply here at any time.'
            : 'Work the queue. Use j and k to move, Enter to open.'
        }
        actions={
          isRequester ? (
            <Link to="/requests/new" className={buttonLinkClass}>
              <PlusIcon className="size-4" />
              New request
            </Link>
          ) : (
            <Button onClick={() => setComposing(true)}>
              <PlusIcon className="size-4" />
              New ticket
              <Kbd>c</Kbd>
            </Button>
          )
        }
      />

      {!isRequester ? (
        <nav aria-label="Saved views" className="flex flex-wrap gap-2">
          {SAVED_VIEWS.map((view) => (
            <ViewButton
              key={view}
              view={view}
              active={(search.view ?? 'open') === view}
              onSelect={() =>
                setSearch({
                  ...search,
                  view,
                  status: undefined,
                  priority: undefined,
                  assignee: undefined,
                })
              }
            />
          ))}
        </nav>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_repeat(3,auto)] sm:items-end">
        <div ref={searchWrap} className="contents">
          <TextField
            type="search"
            label="Search tickets"
            placeholder="Subject or description"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            hint={
              <>
                Press <Kbd>/</Kbd> to focus
              </>
            }
          />
        </div>
        {!isRequester ? (
          <>
            <SelectField
              label="Status"
              value={search.status ?? ''}
              onChange={(event) =>
                setSearch({
                  ...search,
                  status: (event.target.value || undefined) as InboxSearch['status'],
                })
              }
              options={[
                { value: '', label: 'Any status' },
                ...TICKET_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
              ]}
            />
            <SelectField
              label="Priority"
              value={search.priority ?? ''}
              onChange={(event) =>
                setSearch({
                  ...search,
                  priority: (event.target.value || undefined) as InboxSearch['priority'],
                })
              }
              options={[
                { value: '', label: 'Any priority' },
                ...TICKET_PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] })),
              ]}
            />
            <SelectField
              label="Assignee"
              value={search.assignee ?? ''}
              onChange={(event) =>
                setSearch({
                  ...search,
                  assignee: (event.target.value || undefined) as InboxSearch['assignee'],
                })
              }
              options={[
                { value: '', label: 'Anyone' },
                { value: 'me', label: 'Me' },
                { value: 'unassigned', label: 'Unassigned' },
              ]}
            />
          </>
        ) : null}
      </div>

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
      {tickets.data ? (
        <TicketTable
          tickets={visible}
          activeIndex={active}
          onActivate={setActiveIndex}
          isRequester={isRequester}
          filtered={
            search.q !== undefined ||
            (search.view ?? 'open') !== 'open' ||
            Boolean(search.status || search.priority || search.assignee)
          }
        />
      ) : null}
    </div>
  )
}

const buttonLinkClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-accent-fg hover:bg-accent-hover'

function ViewButton({
  view,
  active,
  onSelect,
}: {
  view: SavedView
  active: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onSelect}
      className={cn(
        'rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
        active
          ? 'border-accent bg-accent-subtle text-accent'
          : 'border-border text-fg-muted hover:bg-surface-hover hover:text-fg',
      )}
    >
      {VIEW_LABELS[view]}
    </button>
  )
}
