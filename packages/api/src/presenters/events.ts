import type { AppEvent } from '@beacon/application'

/** Integration event -> SSE payload. Dates leave the API as ISO strings. */
export const presentAppEvent = (event: AppEvent) => ({
  ...event,
  occurredAt: event.occurredAt.toISOString(),
})
