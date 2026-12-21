import { validationError } from '@beacon/domain'

/** Keyset (cursor) pagination: stable under concurrent inserts, O(1) per page. */
export interface Page<T> {
  readonly items: readonly T[]
  readonly nextCursor: string | null
}

export interface CursorPosition {
  readonly createdAt: Date
  readonly id: string
}

export const DEFAULT_PAGE_SIZE = 25
export const MAX_PAGE_SIZE = 100

export function clampPageSize(limit: number | undefined): number {
  if (limit === undefined) return DEFAULT_PAGE_SIZE
  return Math.min(Math.max(Math.trunc(limit), 1), MAX_PAGE_SIZE)
}

const toBase64Url = (text: string): string =>
  btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const fromBase64Url = (text: string): string => atob(text.replaceAll('-', '+').replaceAll('_', '/'))

export function encodeCursor(position: CursorPosition): string {
  return toBase64Url(JSON.stringify([position.createdAt.toISOString(), position.id]))
}

export function decodeCursor(cursor: string): CursorPosition {
  try {
    const [createdAt, id] = JSON.parse(fromBase64Url(cursor)) as [string, string]
    const date = new Date(createdAt)
    if (typeof id !== 'string' || Number.isNaN(date.getTime())) throw new Error('bad cursor')
    return { createdAt: date, id }
  } catch {
    throw validationError('pagination.invalid_cursor', 'The pagination cursor is invalid.')
  }
}

/** Builds a page from `limit + 1` fetched rows: the extra row only signals that more exist. */
export function toPage<T extends { createdAt: Date; id: string }>(
  rows: readonly T[],
  limit: number,
): Page<T> {
  const items = rows.slice(0, limit)
  const last = items.at(-1)
  return {
    items,
    nextCursor: rows.length > limit && last ? encodeCursor(last) : null,
  }
}
