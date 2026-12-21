import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { isApiError } from '../shared/api/api-error'
import { sessionStore } from '../shared/auth/session-store'
import { ToastProvider } from '../shared/ui'
import { createAppRouter } from './router'

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Client errors (4xx) will not fix themselves; only retry network/5xx failures.
        retry: (count, error) => !(isApiError(error) && error.status < 500) && count < 2,
      },
    },
  })
}

export function App() {
  const [queryClient] = useState(createQueryClient)
  const [router] = useState(() => createAppRouter(queryClient))

  // A 401 anywhere clears the token; send the user back to sign-in.
  useEffect(
    () =>
      sessionStore.subscribe(() => {
        if (!sessionStore.getToken()) void router.navigate({ to: '/sign-in' })
      }),
    [router],
  )

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  )
}
