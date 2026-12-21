/**
 * Maps realtime event types to the TanStack Query keys they make stale. Features register
 * their own mappings (see `features/tickets/live.ts`), so this module never imports a feature.
 *
 * A pattern is either an exact event type (`ticket.created`) or a prefix wildcard (`ticket.*`).
 */
export type QueryKeyFactory = () => readonly unknown[]

interface Registration {
  readonly pattern: string
  readonly keys: QueryKeyFactory
}

const registrations: Registration[] = []

/** A subscriber to realtime events, for side effects such as toasts. */
export type RealtimeListener = (event: { readonly type: string }) => void

interface ListenerRegistration {
  readonly pattern: string
  readonly listener: RealtimeListener
}

const listeners: ListenerRegistration[] = []

/** Calls `listener` for every event whose type matches `pattern`. Returns an unregister function. */
export function registerRealtimeListener(pattern: string, listener: RealtimeListener): () => void {
  const registration: ListenerRegistration = { pattern, listener }
  listeners.push(registration)
  return () => {
    const index = listeners.indexOf(registration)
    if (index !== -1) listeners.splice(index, 1)
  }
}

/** Notifies the listeners that match an event type. */
export function notifyRealtimeListeners(event: { readonly type: string }): void {
  for (const { pattern, listener } of [...listeners]) {
    if (matches(pattern, event.type)) listener(event)
  }
}

/** Registers keys to invalidate when a matching event arrives. Returns an unregister function. */
export function registerInvalidation(pattern: string, keys: QueryKeyFactory): () => void {
  const registration: Registration = { pattern, keys }
  registrations.push(registration)
  return () => {
    const index = registrations.indexOf(registration)
    if (index !== -1) registrations.splice(index, 1)
  }
}

/** Every query key that an event of this type should invalidate. */
export function queryKeysFor(eventType: string): (readonly unknown[])[] {
  return registrations
    .filter(({ pattern }) => matches(pattern, eventType))
    .map(({ keys }) => keys())
}

function matches(pattern: string, eventType: string): boolean {
  if (pattern.endsWith('.*')) return eventType.startsWith(pattern.slice(0, -1))
  return pattern === eventType
}
