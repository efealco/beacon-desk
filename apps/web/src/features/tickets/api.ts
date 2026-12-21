import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type {
  CreateTicketBodySchema,
  CreateTicketMessageBodySchema,
  TicketMessageSchema,
  TicketSchema,
  UpdateTicketBodySchema,
} from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'
import type { TicketListFilters } from './inbox-search'

export type TicketDto = z.infer<typeof TicketSchema>
export type TicketMessageDto = z.infer<typeof TicketMessageSchema>
export type CreateTicketBody = z.infer<typeof CreateTicketBodySchema>
export type UpdateTicketBody = z.infer<typeof UpdateTicketBodySchema>
export type CreateTicketMessageBody = z.infer<typeof CreateTicketMessageBodySchema>

/** Query-key factory: the one place that names this feature's cache entries. */
export const ticketKeys = {
  all: ['tickets'] as const,
  list: (filters: TicketListFilters = {}) => [...ticketKeys.all, 'list', filters] as const,
  detail: (id: string) => [...ticketKeys.all, 'detail', id] as const,
  messages: (id: string) => [...ticketKeys.all, 'messages', id] as const,
}

export function useTickets(filters: TicketListFilters = {}) {
  return useQuery({
    queryKey: ticketKeys.list(filters),
    queryFn: () => unwrap(api.tickets.$get({ query: { ...filters } })),
  })
}

export function useTicket(id: string) {
  return useQuery({
    queryKey: ticketKeys.detail(id),
    queryFn: () => unwrap(api.tickets[':id'].$get({ param: { id } })),
  })
}

export function useTicketMessages(id: string) {
  return useQuery({
    queryKey: ticketKeys.messages(id),
    queryFn: () => unwrap(api.tickets[':id'].messages.$get({ param: { id } })),
  })
}

export function useCreateTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateTicketBody) => unwrap(api.tickets.$post({ json: body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ticketKeys.all }),
  })
}

/**
 * Applies a change to the ticket immediately, and restores the previous value if the server
 * refuses it. The list caches are refreshed once the request settles.
 */
export function useUpdateTicket(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (changes: UpdateTicketBody) =>
      unwrap(api.tickets[':id'].$patch({ param: { id }, json: changes })),
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: ticketKeys.detail(id) })
      const previous = queryClient.getQueryData<TicketDto>(ticketKeys.detail(id))
      if (previous) {
        queryClient.setQueryData<TicketDto>(ticketKeys.detail(id), {
          ...previous,
          ...(changes.status ? { status: changes.status } : {}),
          ...(changes.priority ? { priority: changes.priority } : {}),
          ...(changes.assigneeId !== undefined ? { assigneeId: changes.assigneeId } : {}),
        })
      }
      return { previous }
    },
    onError: (_error, _changes, context) => {
      if (context?.previous) queryClient.setQueryData(ticketKeys.detail(id), context.previous)
    },
    onSuccess: (ticket) => {
      queryClient.setQueryData(ticketKeys.detail(id), ticket)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ticketKeys.all }),
  })
}

export function useAddTicketMessage(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: CreateTicketMessageBody) =>
      unwrap(api.tickets[':id'].messages.$post({ param: { id }, json: body })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ticketKeys.all }),
  })
}
