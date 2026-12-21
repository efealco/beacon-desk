import { defineConfig } from 'drizzle-kit'

// Only used to *generate* SQL migrations; applying them is done by src/migrate.ts.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schema/index.ts',
  out: './migrations',
})
