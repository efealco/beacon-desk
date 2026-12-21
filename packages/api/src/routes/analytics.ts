import { getAnalyticsOverviewRoute } from '@beacon/contracts'
import { requireActor } from '../middleware/authenticate'
import { presentAnalyticsOverview } from '../presenters/analytics'
import { createRouter } from '../router'

/** Thin handler: validate (contracts) -> one use case -> present. */
export const analyticsRoutes = createRouter().openapi(getAnalyticsOverviewRoute, async (c) => {
  const query = c.req.valid('query')
  const overview = await c.var.application.analytics.getOverview.execute(requireActor(c), query)
  return c.json(presentAnalyticsOverview(overview), 200)
})
