import { useQuery } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type { AnalyticsOverviewSchema } from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'

export type AnalyticsOverviewDto = z.infer<typeof AnalyticsOverviewSchema>

export interface AnalyticsWindow {
  readonly from: string
  readonly to: string
}

/** Query-key factory for the analytics feature. Realtime events invalidate `all`. */
export const analyticsKeys = {
  all: ['analytics'] as const,
  overview: (window: AnalyticsWindow) => [...analyticsKeys.all, 'overview', window] as const,
}

export function useAnalyticsOverview(window: AnalyticsWindow) {
  return useQuery({
    queryKey: analyticsKeys.overview(window),
    queryFn: () => unwrap(api.analytics.overview.$get({ query: window })),
  })
}
