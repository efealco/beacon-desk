import { createRoute, z } from '@hono/zod-openapi'
import { json } from './common'

export const HealthSchema = z
  .object({
    status: z.literal('ok'),
    runtime: z.enum(['server', 'browser']).openapi({
      description: '`browser` when the API is served by the in-browser demo runtime.',
    }),
    time: z.string(),
  })
  .openapi('Health')

export const healthRoute = createRoute({
  method: 'get',
  path: '/health',
  tags: ['System'],
  summary: 'Liveness probe',
  responses: { 200: json(HealthSchema, 'The API is up') },
})
