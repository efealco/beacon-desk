import type { Problem } from '@beacon/contracts'
import type { ErrorKind } from '@beacon/domain'

export const STATUS_BY_KIND = {
  validation: 422,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  unavailable: 503,
} as const satisfies Record<ErrorKind, number>

const TITLE_BY_STATUS: Record<number, string> = {
  400: 'Bad request',
  401: 'Unauthenticated',
  403: 'Forbidden',
  404: 'Not found',
  409: 'Conflict',
  422: 'Validation failed',
  500: 'Internal server error',
  503: 'Service unavailable',
}

export function problem(
  status: number,
  code: string,
  detail?: string,
  details?: Readonly<Record<string, unknown>>,
): Response {
  const body: Problem = {
    type: 'about:blank',
    title: TITLE_BY_STATUS[status] ?? 'Error',
    status,
    code,
    ...(detail ? { detail } : {}),
    ...(details ? { details: { ...details } } : {}),
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/problem+json' },
  })
}
