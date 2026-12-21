import type { ApplicationDependencies } from '../dependencies'
import { GetAnalyticsOverview } from './get-overview'

export const createAnalyticsModule = (deps: ApplicationDependencies) => ({
  getOverview: new GetAnalyticsOverview(deps),
})

export type AnalyticsModule = ReturnType<typeof createAnalyticsModule>
