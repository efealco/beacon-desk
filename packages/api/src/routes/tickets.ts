import {
  createTicketMessageRoute,
  createTicketRoute,
  getTicketRoute,
  listTicketMessagesRoute,
  listTicketsRoute,
  updateTicketRoute,
} from '@beacon/contracts'
import { asTicketId, asUserId } from '@beacon/domain'
import type { TicketAssigneeFilter } from '@beacon/application'
import { requireActor } from '../middleware/authenticate'
import { presentPage, presentTicket, presentTicketMessage } from '../presenters/presenters'
import { createRouter } from '../router'

/** Maps the `assignee` query value: `me` and `unassigned` are keywords, anything else is a user id. */
const toAssigneeFilter = (value: string): TicketAssigneeFilter =>
  value === 'me' || value === 'unassigned' ? value : asUserId(value)

/** Thin handlers: validate (contracts) -> call one use case -> present. No business logic. */
export const ticketRoutes = createRouter()
  .openapi(listTicketsRoute, async (c) => {
    const { assignee, ...query } = c.req.valid('query')
    const page = await c.var.application.tickets.list.execute(requireActor(c), {
      ...query,
      ...(assignee ? { assignee: toAssigneeFilter(assignee) } : {}),
    })
    return c.json(presentPage(page, presentTicket), 200)
  })
  .openapi(createTicketRoute, async (c) => {
    const ticket = await c.var.application.tickets.create.execute(
      requireActor(c),
      c.req.valid('json'),
    )
    return c.json(presentTicket(ticket), 201)
  })
  .openapi(getTicketRoute, async (c) => {
    const ticket = await c.var.application.tickets.get.execute(
      requireActor(c),
      asTicketId(c.req.valid('param').id),
    )
    return c.json(presentTicket(ticket), 200)
  })
  .openapi(updateTicketRoute, async (c) => {
    const { id } = c.req.valid('param')
    const { assigneeId, ...changes } = c.req.valid('json')
    const ticket = await c.var.application.tickets.update.execute(requireActor(c), {
      ticketId: asTicketId(id),
      ...changes,
      ...(assigneeId === undefined
        ? {}
        : { assigneeId: assigneeId === null ? null : asUserId(assigneeId) }),
    })
    return c.json(presentTicket(ticket), 200)
  })
  .openapi(listTicketMessagesRoute, async (c) => {
    const messages = await c.var.application.tickets.listMessages.execute(
      requireActor(c),
      asTicketId(c.req.valid('param').id),
    )
    return c.json({ items: messages.map(presentTicketMessage) }, 200)
  })
  .openapi(createTicketMessageRoute, async (c) => {
    const message = await c.var.application.tickets.addMessage.execute(requireActor(c), {
      ticketId: asTicketId(c.req.valid('param').id),
      ...c.req.valid('json'),
    })
    return c.json(presentTicketMessage(message), 201)
  })
