import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'
// Side-effect import: registers the tickets feature's invalidation mappings.
import { api } from '../api/client'
import { sessionStore } from '../auth/session-store'
import { startEventStream, type ConnectionStatus } from './event-stream'
import { queryKeysFor } from './invalidation-registry'

/**
 * Keeps server state fresh while the session lasts. Streams `/api/events/stream` with the
 * bearer token and invalidates the query keys each event maps to. Mount it once, in the shell.
 */
export function useLiveUpdates(): ConnectionStatus {
  const queryClient = useQueryClient()
  const token = useSyncExternalStore(sessionStore.subscribe, sessionStore.getToken)
  const [status, setStatus] = useState<ConnectionStatus>('connecting')

  useEffect(() => {
    if (!token) return

    // Events published while the stream was down are not replayed, so refetch on reconnect.
    let wasOffline = false
    return startEventStream({
      open: (signal) => api.events.stream.$get({}, { init: { signal } }),
      onStatus: (next) => {
        if (next === 'offline') wasOffline = true
        if (next === 'live' && wasOffline) {
          wasOffline = false
          void queryClient.invalidateQueries()
        }
        setStatus(next)
      },
      onEvent: (event) => {
        for (const queryKey of queryKeysFor(event.type)) {
          void queryClient.invalidateQueries({ queryKey: [...queryKey] })
        }
      },
      onUnauthorized: () => sessionStore.setToken(null),
    })
  }, [token, queryClient])

  return token ? status : 'offline'
}
