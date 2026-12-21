import {
  assertCan,
  assignTicket,
  canReadTicket,
  changePriority,
  changeStatus,
  isStaff,
  notFound,
  validationError,
  type Actor,
  type Ticket,
  type TicketPriority,
  type TicketStatus,
  type TicketId,
  type UserId,
} from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { Repositories } from '../ports/unit-of-work'
import { loadPolicyTable } from '../sla/policy-table'
import { withSla, type TicketWithSla } from '../sla/ticket-with-sla'

export interface UpdateTicketInput {
  readonly ticketId: TicketId
  readonly status?: TicketStatus
  readonly priority?: TicketPriority
  /** `null` unassigns the ticket. Omit the key to leave the assignee unchanged. */
  readonly assigneeId?: UserId | null
}

const TRACKED_FIELDS = ['status', 'priority', 'assigneeId'] as const

/** Applies status, priority and assignee changes in one PATCH. Each field is optional. */
export class UpdateTicket {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(actor: Actor, input: UpdateTicketInput): Promise<TicketWithSla> {
    assertCan(actor, 'ticket:update')
    if (input.assigneeId !== undefined) assertCan(actor, 'ticket:assign')

    const now = this.deps.clock.now()
    const { before, after } = await this.deps.uow.run(async (repos) => {
      const current = await repos.tickets.findById(actor.organizationId, input.ticketId)
      if (!current || !canReadTicket(actor, current)) throw notFound('ticket', input.ticketId)
      if (input.assigneeId) await assertStaffAssignee(repos, actor, input.assigneeId)

      const next = applyChanges(current, input, now)
      if (next !== current) await repos.tickets.update(next)
      const policies = await loadPolicyTable(repos.sla, actor.organizationId, now)
      return { before: current, after: withSla(next, policies, now) }
    })

    const changes = TRACKED_FIELDS.filter((field) => before[field] !== after[field])
    if (changes.length > 0) {
      this.deps.events.publish({
        type: 'ticket.updated',
        organizationId: after.organizationId,
        actorId: actor.userId,
        ticketId: after.id,
        occurredAt: now,
        changes,
      })
    }
    return after
  }
}

function applyChanges(ticket: Ticket, input: UpdateTicketInput, now: Date): Ticket {
  let next = ticket
  if (input.status) next = changeStatus(next, input.status, now)
  if (input.priority) next = changePriority(next, input.priority, now)
  if (input.assigneeId !== undefined) next = assignTicket(next, input.assigneeId, now)
  return next
}

/** Assignees must be staff of the same organization. Others are a validation error. */
async function assertStaffAssignee(repos: Repositories, actor: Actor, assigneeId: UserId) {
  const membership = await repos.memberships.find(actor.organizationId, assigneeId)
  if (!membership || !isStaff(membership.role)) {
    throw validationError(
      'ticket.invalid_assignee',
      'A ticket can only be assigned to a staff member of this organization.',
      { assigneeId },
    )
  }
}
