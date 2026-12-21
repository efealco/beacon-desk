import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { api, unwrap } from '../../shared/api/client'
import { sessionStore } from '../../shared/auth/session-store'

export const authKeys = { me: ['auth', 'me'] as const }

export const useSessionToken = () =>
  useSyncExternalStore(sessionStore.subscribe, sessionStore.getToken)

export function useCurrentUser() {
  const token = useSessionToken()
  return useQuery({
    queryKey: authKeys.me,
    queryFn: () => unwrap(api.auth.me.$get()),
    enabled: token !== null,
    staleTime: 5 * 60_000,
  })
}

export function useSignIn() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      unwrap(api.auth['sign-in'].$post({ json: input })),
    onSuccess: (session) => {
      queryClient.clear()
      sessionStore.setToken(session.token)
      queryClient.setQueryData(authKeys.me, {
        user: session.user,
        organization: session.organization,
        role: session.role,
      })
    },
  })
}

export function useSignOut() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => unwrap(api.auth['sign-out'].$post()),
    onSettled: () => {
      sessionStore.setToken(null)
      queryClient.clear()
    },
  })
}
