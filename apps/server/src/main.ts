import { serve } from '@hono/node-server'
import { compose } from './composition'
import { loadConfig } from './config'
import { createHttpApp } from './http'

const config = loadConfig()
const { api, dispose } = await compose(config)
const app = createHttpApp(api, config)

const server = serve({ fetch: app.fetch, port: config.PORT }, ({ port }) => {
  console.info(`[http] Beacon Desk API on http://localhost:${port}/api (docs: /api/openapi.json)`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    console.info(`[http] ${signal} received, shutting down`)
    server.close(() => void dispose().finally(() => process.exit(0)))
  })
}
