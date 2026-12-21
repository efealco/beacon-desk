import { eventStreamRoute } from '@beacon/contracts'
import { can } from '@beacon/domain'
import { streamSSE } from 'hono/streaming'
import { requireActor } from '../middleware/authenticate'
import { presentAppEvent } from '../presenters/events'
import { createRouter } from '../router'

/** Well under the 30 s idle timeout of common proxies and load balancers. */
export const DEFAULT_KEEP_ALIVE_MS = 15_000

/**
 * Server-Sent Events. Staff receive every AppEvent of their organization. Requesters get the
 * `ready` event and keep-alives only: events carry ids, not ownership, so filtering them per
 * requester would need a ticket lookup per event (see docs/ARCHITECTURE.md, Realtime).
 */
export const eventRoutes = createRouter().openapi(eventStreamRoute, (c) => {
  const actor = requireActor(c)
  const { events, keepAliveMs } = c.var
  const receivesEvents = can(actor, 'ticket:read-all')

  // Proxies such as nginx buffer responses by default, which would hold every event back.
  c.header('X-Accel-Buffering', 'no')

  return streamSSE(c, async (stream) => {
    let nextId = 0
    const send = (type: string, data: unknown) =>
      stream.writeSSE({ event: type, id: String(++nextId), data: JSON.stringify(data) })

    // Queued synchronously before subscribing, so `ready` always precedes the first event
    // and no event published in between is missed.
    const ready = stream.writeSSE({ event: 'ready', data: JSON.stringify({ receivesEvents }) })

    const unsubscribe = receivesEvents
      ? events.subscribe(actor.organizationId, (event) => {
          void send(event.type, presentAppEvent(event))
        })
      : () => {}
    const keepAlive = setInterval(() => void stream.write(': keep-alive\n\n'), keepAliveMs)

    await ready

    // The handler must stay open until the client goes away; then release the subscription.
    await new Promise<void>((resolve) => {
      stream.onAbort(() => {
        clearInterval(keepAlive)
        unsubscribe()
        resolve()
      })
    })
  })
})
