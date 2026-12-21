import { useQuery } from '@tanstack/react-query'
import { api, unwrap } from '../../shared/api/client'

export const systemKeys = { health: ['system', 'health'] as const }

/** The health payload plus the round trip measured in this browser. */
export interface HealthReading {
  readonly status: 'ok'
  readonly runtime: 'server' | 'browser'
  readonly time: string
  readonly latencyMs: number
}

/** Calls GET /api/health through the typed client and times the request on the client. */
export function useHealth() {
  return useQuery({
    queryKey: systemKeys.health,
    queryFn: async (): Promise<HealthReading> => {
      const started = performance.now()
      const body = await unwrap(api.health.$get())
      return { ...body, latencyMs: performance.now() - started }
    },
    staleTime: 0,
    retry: false,
  })
}
