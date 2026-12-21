import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { isAppError } from '@beacon/domain'
import { problem, STATUS_BY_KIND } from '../problem'

/** Maps every thrown error to problem+json. Unknown errors are logged and hidden. */
export const errorHandler: ErrorHandler = (error) => {
  if (isAppError(error)) {
    return problem(STATUS_BY_KIND[error.kind], error.code, error.message, error.details)
  }
  if (error instanceof HTTPException) {
    return problem(error.status, 'http.error', error.message)
  }
  console.error('[api] unhandled error', error)
  return problem(500, 'internal', 'Something went wrong.')
}
