import { hc, type ClientResponse } from 'hono/client'
import type { SuccessStatusCode } from 'hono/utils/http-status'
import type { ApiRoutes } from '@beacon/api'
import type { Problem } from '@beacon/contracts'
import { API_BASE_URL } from '../../runtime/backend'
import { sessionStore } from '../auth/session-store'
import { ApiError } from './api-error'

/**
 * Typed API client generated from the server's route types (Hono RPC). Paths, params,
 * bodies and responses are checked at compile time against @beacon/api.
 */
export const api = hc<ApiRoutes>(new URL(API_BASE_URL, location.origin).toString(), {
  headers: (): Record<string, string> => {
    const token = sessionStore.getToken()
    return token ? { authorization: `Bearer ${token}` } : {}
  },
})

/** The body type of the 2xx members of a typed response union. */
type SuccessBody<R> =
  R extends ClientResponse<infer Body, infer Status, string>
    ? Status extends SuccessStatusCode
      ? Body
      : never
    : never

/** Returns the JSON body of a 2xx response, or throws `ApiError` with the problem. */
export async function unwrap<R extends ClientResponse<unknown, number, string>>(
  request: Promise<R>,
): Promise<SuccessBody<R>> {
  const response = await request
  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as SuccessBody<R>
  }

  const problem = (await response.json().catch(() => undefined)) as Problem | undefined
  if (response.status === 401) sessionStore.setToken(null)
  throw new ApiError(response.status, problem)
}

/**
 * GET a JSON document that is not part of the typed client (for example the OpenAPI document,
 * which the router serves outside the Hono RPC types). Throws `ApiError` on a non-2xx status.
 */
export async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { accept: 'application/json' } })
  if (!response.ok) {
    const problem = (await response.json().catch(() => undefined)) as Problem | undefined
    throw new ApiError(response.status, problem)
  }
  return (await response.json()) as T
}
