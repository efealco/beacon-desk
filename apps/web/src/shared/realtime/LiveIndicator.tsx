import type { ConnectionStatus } from './event-stream'

const LABELS: Record<ConnectionStatus, string> = {
  connecting: 'Connecting',
  live: 'Live',
  offline: 'Offline',
}

const DOT_TONES: Record<ConnectionStatus, string> = {
  connecting: 'bg-fg-subtle',
  live: 'bg-success',
  offline: 'bg-warning',
}

/** Tiny header indicator for the realtime connection. */
export function LiveIndicator({ status }: { readonly status: ConnectionStatus }) {
  return (
    <span
      role="status"
      aria-label={`Realtime updates: ${LABELS[status]}`}
      className="flex items-center gap-1.5 text-xs text-fg-muted"
    >
      <span aria-hidden className={`size-1.5 rounded-full ${DOT_TONES[status]}`} />
      {LABELS[status]}
    </span>
  )
}
