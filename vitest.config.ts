import { defineConfig } from 'vitest/config'

/**
 * One Vitest run for the whole monorepo. Each workspace is a project so failures are
 * labelled by package. `apps/web` contributes its own project from its Vite config.
 */
export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/server', 'apps/web'],
  },
})
