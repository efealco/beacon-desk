import { z } from 'zod'

const ConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8787),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required, e.g. postgres://beacon:beacon@localhost:5432/beacon'),
  /** Comma-separated browser origins allowed to call the API (the web app in dev). */
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  /** Insert the demo workspace on start-up when the database is empty. */
  SEED_DEMO_DATA: z.stringbool().default(false),
  /** How often `sla.scan` runs. Whole minutes on the server (cron), at most 59 minutes. */
  SLA_SCAN_INTERVAL_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(3540)
    .refine((seconds) => seconds % 60 === 0, 'must be a whole number of minutes')
    .default(60),
  /**
   * Trust the first `X-Forwarded-For` address as the client IP. Enable only behind a proxy
   * that overwrites that header; otherwise clients could pick their own rate-limit key.
   */
  TRUST_PROXY: z.stringbool().default(false),
  /** Optional. Without it, AI features run in deterministic demo mode. Never logged. */
  ANTHROPIC_API_KEY: z.string().optional(),
})

export type Config = z.infer<typeof ConfigSchema>

/** Parses the environment once, at start-up, and fails fast with every problem listed. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = ConfigSchema.safeParse(env)
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    throw new Error(`Invalid configuration:\n${problems.join('\n')}`)
  }
  return result.data
}
