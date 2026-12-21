import type { CurrentUser, Page, TicketWithSla } from '@beacon/application'
import type { Organization, SlaTargetStatus, TicketSla, TicketMessage, User } from '@beacon/domain'

/**
 * Domain -> wire format. Presenters are the only place that decides what leaves the
 * API (e.g. `passwordHash` never does) and how dates are serialized.
 */
export const presentUser = (user: User) => ({ id: user.id, email: user.email, name: user.name })

export const presentOrganization = (organization: Organization) => ({
  id: organization.id,
  name: organization.name,
  slug: organization.slug,
})

export const presentCurrentUser = ({ actor, user, organization }: CurrentUser) => ({
  user: presentUser(user),
  organization: presentOrganization(organization),
  role: actor.role,
})

const presentSlaTarget = (target: SlaTargetStatus) => ({
  state: target.state,
  dueAt: target.dueAt.toISOString(),
  completedAt: target.completedAt?.toISOString() ?? null,
})

export const presentSla = (sla: TicketSla) => ({
  firstResponse: presentSlaTarget(sla.firstResponse),
  resolution: presentSlaTarget(sla.resolution),
})

export const presentTicket = (ticket: TicketWithSla) => ({
  id: ticket.id,
  subject: ticket.subject,
  description: ticket.description,
  status: ticket.status,
  priority: ticket.priority,
  requesterId: ticket.requesterId,
  assigneeId: ticket.assigneeId,
  firstResponseAt: ticket.firstResponseAt?.toISOString() ?? null,
  resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
  createdAt: ticket.createdAt.toISOString(),
  updatedAt: ticket.updatedAt.toISOString(),
  sla: presentSla(ticket.sla),
})

export const presentTicketMessage = (message: TicketMessage) => ({
  id: message.id,
  ticketId: message.ticketId,
  authorId: message.authorId,
  visibility: message.visibility,
  body: message.body,
  createdAt: message.createdAt.toISOString(),
})

export const presentPage = <T, R>(page: Page<T>, present: (item: T) => R) => ({
  items: page.items.map(present),
  nextCursor: page.nextCursor,
})
