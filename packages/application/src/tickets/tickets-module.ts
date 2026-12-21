import type { ApplicationDependencies } from '../dependencies'
import { AddTicketMessage } from './add-ticket-message'
import { CreateTicket } from './create-ticket'
import { GetTicket } from './get-ticket'
import { ListTicketMessages } from './list-ticket-messages'
import { ListTickets } from './list-tickets'
import { UpdateTicket } from './update-ticket'

export const createTicketsModule = (deps: ApplicationDependencies) => ({
  create: new CreateTicket(deps),
  list: new ListTickets(deps),
  get: new GetTicket(deps),
  update: new UpdateTicket(deps),
  addMessage: new AddTicketMessage(deps),
  listMessages: new ListTicketMessages(deps),
})

export type TicketsModule = ReturnType<typeof createTicketsModule>
