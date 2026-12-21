import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

/**
 * E2E against the production build of the static demo: the whole backend runs in the
 * browser's service worker, exactly as on GitHub Pages (same base path).
 */
const PORT = Number(process.env.PW_PORT ?? 4310)
const BASE = '/beacon-desk/'
// Sandboxes with a preinstalled Chromium of another revision can point to it.
const LOCAL_CHROMIUM = process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium'
const executablePath = !process.env.CI && existsSync(LOCAL_CHROMIUM) ? LOCAL_CHROMIUM : undefined

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  // The first request cold-boots Postgres (WASM) and hashes a password with 600k PBKDF2
  // iterations; on a busy CI machine that alone can take several seconds.
  expect: { timeout: 20_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}${BASE}`,
    trace: 'off',
    serviceWorkers: 'allow',
    launchOptions: { executablePath },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `VITE_BASE=${BASE} npm run build && npx vite preview --port ${PORT} --strictPort --base ${BASE}`,
    url: `http://localhost:${PORT}${BASE}`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
