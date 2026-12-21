/**
 * The single error type that crosses layer boundaries.
 *
 * Domain and application code throw `AppError`; the API layer maps `kind` to an HTTP
 * status and renders RFC 9457 problem details. Never throw plain `Error` for an
 * expected failure: unexpected errors become 500s.
 */
export type ErrorKind =
  'validation' | 'unauthenticated' | 'forbidden' | 'not_found' | 'conflict' | 'unavailable'

export class AppError extends Error {
  readonly kind: ErrorKind
  /** Stable, machine-readable code, e.g. `ticket.subject_too_short`. */
  readonly code: string
  readonly details: Readonly<Record<string, unknown>> | undefined

  constructor(
    kind: ErrorKind,
    code: string,
    message: string,
    details?: Readonly<Record<string, unknown>>,
  ) {
    super(message)
    this.name = 'AppError'
    this.kind = kind
    this.code = code
    this.details = details
  }
}

export const validationError = (
  code: string,
  message: string,
  details?: Readonly<Record<string, unknown>>,
): AppError => new AppError('validation', code, message, details)

export const unauthenticated = (message = 'Authentication required.'): AppError =>
  new AppError('unauthenticated', 'auth.unauthenticated', message)

export const forbidden = (code: string, message: string): AppError =>
  new AppError('forbidden', code, message)

export const notFound = (entity: string, id: string): AppError =>
  new AppError('not_found', `${entity}.not_found`, `${entity} ${id} was not found.`, { id })

export const conflict = (code: string, message: string): AppError =>
  new AppError('conflict', code, message)

export const isAppError = (error: unknown): error is AppError => error instanceof AppError

/** An upstream dependency (such as the AI provider) is unavailable. Retrying later may help. */
export const unavailable = (code: string, message: string): AppError =>
  new AppError('unavailable', code, message)
