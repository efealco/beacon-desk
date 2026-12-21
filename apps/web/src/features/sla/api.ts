import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type { SlaPolicySchema, UpdateSlaPoliciesBodySchema } from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'

export type SlaPolicyDto = z.infer<typeof SlaPolicySchema>
export type UpdateSlaPoliciesBody = z.infer<typeof UpdateSlaPoliciesBodySchema>

/** Query-key factory for the SLA feature. */
export const slaKeys = {
  all: ['sla'] as const,
  policies: () => [...slaKeys.all, 'policies'] as const,
}

export function useSlaPolicies(enabled = true) {
  return useQuery({
    queryKey: slaKeys.policies(),
    queryFn: () => unwrap(api.sla.policies.$get()),
    enabled,
    select: (data) => data.items,
  })
}

export function useUpdateSlaPolicies() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateSlaPoliciesBody) => unwrap(api.sla.policies.$put({ json: body })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: slaKeys.all }),
  })
}
