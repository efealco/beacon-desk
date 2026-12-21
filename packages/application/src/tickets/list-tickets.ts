import {
  assertCan,
  can,
  type Actor,
  type Ticket,
  type TicketPriority,
  type TicketStatus,
  type UserId,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import { clampPageSize, decodeCursor, type Page } from '../shared/pagination'
import type { TicketQuery } from './ports'

/** `me` is the caller, `unassigned` matches tickets without an assignee, otherwise a user id. */
export type TicketAssigneeFilter = 'me' | 'unassigned' | UserId

export interface ListTicketsInput {
  readonly status?: TicketStatus
  readonly priority?: TicketPriority
  readonly assignee?: TicketAssigneeFilter
  readonly q?: string
  readonly cursor?: string
  readonly limit?: number
}

export class ListTickets {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: ListTicketsInput = {}): Promise<Page<Ticket>> {
    assertCan(actor, 'ticket:read')
    const seesAll = can(actor, 'ticket:read-all')
    const search = input.q?.trim()

    return this.deps.uow.run((repos) =>
      repos.tickets.list({
        organizationId: actor.organizationId,
        ...(seesAll ? {} : { requesterId: actor.userId }),
        ...(input.status ? { status: input.status } : {}),
        ...(input.priority ? { priority: input.priority } : {}),
        ...assigneeFilter(actor, input.assignee),
        ...(search ? { search } : {}),
        ...(input.cursor ? { after: decodeCursor(input.cursor) } : {}),
        limit: clampPageSize(input.limit),
      }),
    )
  }
}

function assigneeFilter(
  actor: Actor,
  assignee: TicketAssigneeFilter | undefined,
): Pick<TicketQuery, 'assigneeId' | 'unassigned'> | Record<string, never> {
  if (!assignee) return {}
  if (assignee === 'unassigned') return { unassigned: true }
  return { assigneeId: assignee === 'me' ? actor.userId : assignee }
}
