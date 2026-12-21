import { createTicketRoute, getTicketRoute, listTicketsRoute } from '@beacon/contracts'
import { asTicketId, asUserId } from '@beacon/domain'
import { requireActor } from '../middleware/authenticate'
import { presentPage, presentTicket } from '../presenters/presenters'
import { createRouter } from '../router'

/** Thin handlers: validate (contracts) -> call one use case -> present. No business logic. */
export const ticketRoutes = createRouter()
  .openapi(listTicketsRoute, async (c) => {
    const { assigneeId, ...query } = c.req.valid('query')
    const page = await c.var.application.tickets.list.execute(requireActor(c), {
      ...query,
      ...(assigneeId ? { assigneeId: asUserId(assigneeId) } : {}),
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
