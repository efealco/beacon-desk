import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

/**
 * Captures the README screenshots and the demo GIF from the production build of the static
 * demo (the same build and base path as the e2e suite). Run with `npm run screenshots`.
 */
const PORT = Number(process.env.PW_PORT ?? 4311)
const BASE = '/beacon-desk/'
const LOCAL_CHROMIUM = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium'
const executablePath = !process.env.CI && existsSync(LOCAL_CHROMIUM) ? LOCAL_CHROMIUM : undefined

export default defineConfig({
  testDir: 'screenshots',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE}`,
    trace: 'off',
    serviceWorkers: 'allow',
    launchOptions: { executablePath },
  },
  projects: [
    {
      name: 'screenshots',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: {
    command: `VITE_BASE=${BASE} npm run build && npx vite preview --port ${PORT} --strictPort --base ${BASE}`,
    url: `http://localhost:${PORT}${BASE}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
