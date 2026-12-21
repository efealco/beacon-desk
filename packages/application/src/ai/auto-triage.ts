import type { AppEvent } from '../events/app-event'
import type { Application } from '../application'

/** Anything that can listen to every event of every organization (the in-memory bus does). */
export interface AllEventsSubscriber {
  subscribeAll(listener: (event: AppEvent) => void): () => void
}

/**
 * Runs AI triage after each `ticket.created`, in the background. Failures are logged and
 * never reach the request that created the ticket. Composition roots call this once at
 * start-up. The integrator may move it onto the JobQueue (WP-2) later.
 */
export function startAutoTriage(app: Application, bus: AllEventsSubscriber): () => void {
  return bus.subscribeAll((event) => {
    if (event.type !== 'ticket.created') return
    app.ai.triageTicket
      .runForTicket(event.organizationId, event.ticketId)
      .catch((error: unknown) => console.warn('[ai] automatic triage failed', error))
  })
}
