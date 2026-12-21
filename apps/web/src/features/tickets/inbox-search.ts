import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from '@beacon/domain'

/**
 * Saved views are named presets over the list filters. The URL carries the view and the
 * explicit filters; the view decides the defaults. Keep this file free of React so the
 * parsing rules can be tested on their own.
 */
export const SAVED_VIEWS = ['mine', 'unassigned', 'urgent', 'open', 'resolved'] as const
export type SavedView = (typeof SAVED_VIEWS)[number]

export const VIEW_LABELS: Record<SavedView, string> = {
  mine: 'My tickets',
  unassigned: 'Unassigned',
  urgent: 'Urgent',
  open: 'All open',
  resolved: 'Resolved',
}

/** Statuses that count as "open" for the All open view. */
const OPEN_STATUSES: readonly TicketStatus[] = ['new', 'open', 'pending']

export interface InboxSearch {
  /** Missing means the default view (All open). */
  readonly view?: SavedView
  readonly status?: TicketStatus
  readonly priority?: TicketPriority
  /** `any` (no filter) is the default and is never written to the URL. */
  readonly assignee?: 'me' | 'unassigned'
  readonly q?: string
}

export const DEFAULT_VIEW: SavedView = 'open'

const SEARCH_MAX_LENGTH = 200

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined
}

/** Parses untrusted URL search params. Unknown or invalid values are dropped, never thrown. */
export function parseInboxSearch(raw: Record<string, unknown>): InboxSearch {
  const view = pick(raw.view, SAVED_VIEWS)
  const status = pick(raw.status, TICKET_STATUSES)
  const priority = pick(raw.priority, TICKET_PRIORITIES)
  const assignee = pick(raw.assignee, ['me', 'unassigned'] as const)
  const q =
    typeof raw.q === 'string' && raw.q.trim() !== '' ? raw.q.slice(0, SEARCH_MAX_LENGTH) : undefined
  return {
    ...(view ? { view } : {}),
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(assignee ? { assignee } : {}),
    ...(q ? { q } : {}),
  }
}

/** The search params to write to the URL. Defaults are omitted so URLs stay short. */
export function serializeInboxSearch(search: InboxSearch): Record<string, string> {
  const out: Record<string, string> = {}
  if (search.view && search.view !== DEFAULT_VIEW) out.view = search.view
  if (search.status) out.status = search.status
  if (search.priority) out.priority = search.priority
  if (search.assignee) out.assignee = search.assignee
  if (search.q) out.q = search.q
  return out
}

/** The filters sent to `GET /api/tickets`, derived from a saved view plus explicit filters. */
export interface TicketListFilters {
  readonly status?: TicketStatus
  readonly priority?: TicketPriority
  readonly assignee?: 'me' | 'unassigned'
  readonly q?: string
}

export function toTicketListFilters(search: InboxSearch): TicketListFilters {
  const view = search.view ?? DEFAULT_VIEW
  const fromView: TicketListFilters = viewDefaults(view)
  // Explicit URL filters win over the view's defaults.
  return {
    ...fromView,
    ...(search.status ? { status: search.status } : {}),
    ...(search.priority ? { priority: search.priority } : {}),
    ...(search.assignee ? { assignee: search.assignee } : {}),
    ...(search.q ? { q: search.q } : {}),
  }
}

function viewDefaults(view: SavedView): TicketListFilters {
  switch (view) {
    case 'mine':
      return { assignee: 'me' }
    case 'unassigned':
      return { assignee: 'unassigned' }
    case 'urgent':
      return { priority: 'urgent' }
    case 'resolved':
      return { status: 'resolved' }
    case 'open':
      return {}
  }
}

/**
 * The "All open" view has no single status filter in the API, so the page drops closed
 * and resolved tickets after the fetch when no explicit status is chosen.
 */
export function isOpenStatus(status: TicketStatus): boolean {
  return OPEN_STATUSES.includes(status)
}

export function appliesClientOnlyOpenFilter(search: InboxSearch): boolean {
  return (search.view ?? DEFAULT_VIEW) === 'open' && !search.status
}
