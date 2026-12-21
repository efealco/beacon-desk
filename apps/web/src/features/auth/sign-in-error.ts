import { isApiError } from '../../shared/api/api-error'

/**
 * The message under the sign-in form. A 429 names the wait, taken from `retryAfterSeconds`
 * in the problem details, so the visitor knows when to try again.
 */
export function signInErrorMessage(error: unknown): string {
  if (isApiError(error) && error.status === 429) {
    const seconds = error.problem?.details?.retryAfterSeconds
    if (typeof seconds === 'number' && seconds > 0) {
      return `Too many sign-in attempts. Try again in ${formatWait(seconds)}.`
    }
    return 'Too many sign-in attempts. Try again later.'
  }
  return error instanceof Error ? error.message : 'Sign-in failed. Try again.'
}

/** "45 seconds", "1 minute", "15 minutes". Rounds up so the visitor never retries too early. */
export function formatWait(seconds: number): string {
  if (seconds < 60) return seconds === 1 ? '1 second' : `${seconds} seconds`
  const minutes = Math.ceil(seconds / 60)
  return minutes === 1 ? '1 minute' : `${minutes} minutes`
}
