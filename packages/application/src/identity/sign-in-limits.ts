/** Sign-in and sign-up limits, applied in apps/server. Windows are 15 minutes. */
export const AUTH_RATE_LIMIT_WINDOW_SECONDS = 15 * 60

/** Attempts per normalized email and client IP. A successful sign-in clears this key. */
export const EMAIL_AND_IP_ATTEMPT_LIMIT = 5

/** Attempts per client IP, across every email. */
export const IP_ATTEMPT_LIMIT = 20
