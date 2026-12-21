import { createRoute, z } from '@hono/zod-openapi'
import { bearerAuth, errorResponses, IsoDateTime, Uuid } from './common'

/**
 * One event on the stream. `data` carries the AppEvent payload with ids and ISO dates.
 * The SSE framing (`event:`, `data:`, `id:`) is documented in the route description.
 */
export const LiveEventSchema = z
  .object({
    type: z.string().openapi({ example: 'ticket.created' }),
    organizationId: Uuid,
    occurredAt: IsoDateTime,
  })
  .openapi('LiveEvent')

export const EVENT_STREAM_DESCRIPTION = [
  'Server-Sent Events for the actor’s organization.',
  '',
  'Framing: an initial `event: ready`, then one `event: <type>` per AppEvent with `data:` set to',
  'the JSON payload (see LiveEvent) and an incrementing `id:`. A `: keep-alive` comment is sent',
  'every 15 seconds so proxies keep the connection open.',
  '',
  'Only staff roles (those with `ticket:read-all`) receive AppEvents. Requesters receive `ready`',
  'and keep-alives only: events carry ids, not ownership, so the stream cannot yet filter per',
  'requester without re-checking each ticket. Requesters should refresh on navigation instead.',
  '',
  'Responses are never cached or buffered (`cache-control: no-cache`, `x-accel-buffering: no`).',
].join('\n')

export const eventStreamRoute = createRoute({
  method: 'get',
  path: '/events/stream',
  tags: ['Realtime'],
  summary: 'Stream organization events (Server-Sent Events)',
  description: EVENT_STREAM_DESCRIPTION,
  security: bearerAuth,
  responses: {
    200: {
      description: 'An open event stream',
      content: { 'text/event-stream': { schema: z.string().openapi({ example: 'event: ready' }) } },
    },
    401: errorResponses[401],
  },
})
