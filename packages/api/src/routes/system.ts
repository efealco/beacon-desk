import { healthRoute } from '@beacon/contracts'
import { createRouter } from '../router'

export const systemRoutes = createRouter().openapi(healthRoute, (c) =>
  c.json({ status: 'ok' as const, runtime: c.var.runtime, time: new Date().toISOString() }, 200),
)
