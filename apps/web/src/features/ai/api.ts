import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type { AiStatusSchema, AiSuggestionSchema, AiUsageSummarySchema } from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'

export type AiSuggestionDto = z.infer<typeof AiSuggestionSchema>
export type AiStatusDto = z.infer<typeof AiStatusSchema>
export type AiUsageDto = z.infer<typeof AiUsageSummarySchema>

/** Query-key factory: the one place that names this feature's cache entries. */
export const aiKeys = {
  all: ['ai'] as const,
  status: () => [...aiKeys.all, 'status'] as const,
  suggestions: (ticketId: string) => [...aiKeys.all, 'suggestions', ticketId] as const,
  usage: () => [...aiKeys.all, 'usage'] as const,
}

export function useAiStatus() {
  return useQuery({
    queryKey: aiKeys.status(),
    queryFn: () => unwrap(api.ai.status.$get()),
    staleTime: 30_000,
  })
}

export function useSuggestions(ticketId: string) {
  return useQuery({
    queryKey: aiKeys.suggestions(ticketId),
    queryFn: () => unwrap(api.ai.tickets[':id'].suggestions.$get({ param: { id: ticketId } })),
  })
}

export function useAiUsage(enabled: boolean) {
  return useQuery({
    queryKey: aiKeys.usage(),
    queryFn: () => unwrap(api.ai.usage.$get()),
    enabled,
  })
}

/** Runs triage or drafting. Both return a suggestion, which may be a failed one. */
export function useRequestSuggestion(ticketId: string, kind: 'triage' | 'draft') {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      kind === 'triage'
        ? unwrap(api.ai.tickets[':id'].triage.$post({ param: { id: ticketId } }))
        : unwrap(api.ai.tickets[':id'].draft.$post({ param: { id: ticketId } })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.suggestions(ticketId) }),
  })
}

/** Accepting applies the suggestion on the server, so the ticket caches are refreshed too. */
export function useDecideSuggestion(ticketId: string) {
  const queryClient = useQueryClient()
  const settle = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: aiKeys.suggestions(ticketId) }),
      queryClient.invalidateQueries({ queryKey: ['tickets'] }),
      queryClient.invalidateQueries({ queryKey: aiKeys.usage() }),
    ])
  const accept = useMutation({
    mutationFn: (input: { id: string; body?: string }) =>
      unwrap(
        api.ai.suggestions[':id'].accept.$post({
          param: { id: input.id },
          json: input.body === undefined ? {} : { body: input.body },
        }),
      ),
    onSuccess: settle,
  })
  const reject = useMutation({
    mutationFn: (id: string) => unwrap(api.ai.suggestions[':id'].reject.$post({ param: { id } })),
    onSuccess: settle,
  })
  return { accept, reject }
}
