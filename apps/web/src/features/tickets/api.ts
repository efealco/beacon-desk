import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type { CreateTicketBodySchema, TicketSchema } from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'

export type TicketDto = z.infer<typeof TicketSchema>
export type CreateTicketBody = z.infer<typeof CreateTicketBodySchema>

/** Query-key factory: the one place that names this feature's cache entries. */
export const ticketKeys = {
  all: ['tickets'] as const,
  list: () => [...ticketKeys.all, 'list'] as const,
  detail: (id: string) => [...ticketKeys.all, 'detail', id] as const,
}

export function useTickets() {
  return useQuery({
    queryKey: ticketKeys.list(),
    queryFn: () => unwrap(api.tickets.$get({ query: {} })),
  })
}

export function useCreateTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateTicketBody) => unwrap(api.tickets.$post({ json: body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ticketKeys.all }),
  })
}
