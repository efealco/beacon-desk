import { NoOpRateLimiter } from '@beacon/application'
import type { AuthRateLimit } from '../middleware/auth-rate-limit'

/** Test helper: sign-in and sign-up are never limited, so unrelated tests can sign in freely. */
export const unlimitedAuth: AuthRateLimit = {
  emailAndIp: new NoOpRateLimiter(),
  ip: new NoOpRateLimiter(),
  clientAddress: () => null,
}
