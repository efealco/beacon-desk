import type { ApplicationDependencies } from '../dependencies'
import { CreateTicket } from './create-ticket'
import { GetTicket } from './get-ticket'
import { ListTickets } from './list-tickets'

export const createTicketsModule = (deps: ApplicationDependencies) => ({
  create: new CreateTicket(deps),
  list: new ListTickets(deps),
  get: new GetTicket(deps),
})

export type TicketsModule = ReturnType<typeof createTicketsModule>
