import type { Application } from '../application'
import type { AllEventsSubscriber } from '../ai/auto-triage'

/**
 * Records an audit row for every committed event. Composition roots call this once at
 * start-up, next to `startAutoTriage`. A failed write is logged and never reaches the
 * request that caused the change.
 */
export function startAuditRecorder(app: Application, bus: AllEventsSubscriber): () => void {
  return bus.subscribeAll((event) => {
    app.audit.record.execute(event).catch((error: unknown) => {
      console.error(`[audit] could not record ${event.type}`, error)
    })
  })
}
