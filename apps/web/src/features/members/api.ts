import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type {
  AddMemberBodySchema,
  ChangeMemberRoleBodySchema,
  MemberSchema,
} from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'

export type MemberDto = z.infer<typeof MemberSchema>
export type AddMemberBody = z.infer<typeof AddMemberBodySchema>
export type ChangeMemberRoleBody = z.infer<typeof ChangeMemberRoleBodySchema>

/** Query-key factory for the members feature. */
export const memberKeys = {
  all: ['members'] as const,
  list: () => [...memberKeys.all, 'list'] as const,
}

export function useMembers(enabled = true) {
  return useQuery({
    queryKey: memberKeys.list(),
    queryFn: async () => (await unwrap(api.members.$get())).items,
    enabled,
  })
}

export function useAddMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: AddMemberBody) => unwrap(api.members.$post({ json: body })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: memberKeys.all }),
  })
}

export function useChangeMemberRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string } & ChangeMemberRoleBody) =>
      unwrap(api.members[':userId'].$patch({ param: { userId }, json: { role } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: memberKeys.all }),
  })
}

export function useRemoveMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => unwrap(api.members[':userId'].$delete({ param: { userId } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: memberKeys.all }),
  })
}
