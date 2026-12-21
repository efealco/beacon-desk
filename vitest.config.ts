import { defineConfig } from 'vitest/config'

/**
 * One Vitest run for the whole monorepo. Each workspace is a project so failures are
 * labelled by package. `apps/web` contributes its own project from its Vite config.
 */
export default defineConfig({
  test: {
    // PGlite-backed suites boot a WASM Postgres per file; under parallel load that can
    // exceed the 10 s default hook timeout.
    hookTimeout: 60_000,
    testTimeout: 30_000,
    projects: ['packages/*', 'apps/server', 'apps/web'],
  },
})
