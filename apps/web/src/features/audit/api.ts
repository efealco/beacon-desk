import { useInfiniteQuery } from '@tanstack/react-query'
import type { z } from '@beacon/contracts'
import type { AuditEventSchema } from '@beacon/contracts'
import { api, unwrap } from '../../shared/api/client'

export type AuditEventDto = z.infer<typeof AuditEventSchema>

export interface AuditFilters {
  readonly action?: string
  readonly actorId?: string
}

/** Query-key factory for the audit trail. Filters are part of the key, so each view caches apart. */
export const auditKeys = {
  all: ['audit'] as const,
  list: (filters: AuditFilters) => [...auditKeys.all, 'list', filters] as const,
}

const PAGE_SIZE = 25

/** Newest-first trail with "load more": each page follows the previous page's cursor. */
export function useAuditEvents(filters: AuditFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: auditKeys.list(filters),
    enabled,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      unwrap(
        api['audit-events'].$get({
          query: {
            limit: String(PAGE_SIZE),
            ...(pageParam ? { cursor: pageParam } : {}),
            ...(filters.action ? { action: filters.action } : {}),
            ...(filters.actorId ? { actorId: filters.actorId } : {}),
          },
        }),
      ),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
}
