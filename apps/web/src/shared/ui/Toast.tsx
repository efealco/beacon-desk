import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { CloseIcon } from './icons'
import { cn } from './cn'

export type ToastTone = 'neutral' | 'success' | 'danger'

export interface ToastOptions {
  readonly title: string
  readonly description?: string
  readonly tone?: ToastTone
  /** Milliseconds before the toast dismisses itself. Defaults to 4 seconds. */
  readonly durationMs?: number
}

interface ToastRecord extends ToastOptions {
  readonly id: number
}

interface ToastContextValue {
  readonly toast: (options: ToastOptions) => number
  readonly dismiss: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const TONE_BAR: Record<ToastTone, string> = {
  neutral: 'bg-fg-subtle',
  success: 'bg-success',
  danger: 'bg-danger',
}

const DEFAULT_DURATION_MS = 4_000

/** Mounts the toast region. Put it once, above every page that can show a toast. */
export function ToastProvider({
  children,
  maxVisible = 3,
}: {
  children: ReactNode
  maxVisible?: number
}) {
  const [toasts, setToasts] = useState<readonly ToastRecord[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current++
      setToasts((current) => [...current, { ...options, id }].slice(-maxVisible))
      return id
    },
    [maxVisible],
  )

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext value={value}>
      {children}
      <section
        aria-label="Notifications"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end"
      >
        {toasts.map((item) => (
          <ToastItem key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </section>
    </ToastContext>
  )
}

function ToastItem({ item, onDismiss }: { item: ToastRecord; onDismiss: (id: number) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(item.id), item.durationMs ?? DEFAULT_DURATION_MS)
    return () => clearTimeout(timer)
  }, [item.id, item.durationMs, onDismiss])

  return (
    <div className="pointer-events-auto relative flex w-full max-w-sm animate-rise-in items-start gap-3 overflow-hidden rounded-xl border border-border bg-surface py-3 pr-2 pl-4 shadow-overlay">
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-0 left-0 w-1', TONE_BAR[item.tone ?? 'neutral'])}
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-medium">{item.title}</p>
        {item.description ? <p className="text-xs text-fg-muted">{item.description}</p> : null}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(item.id)}
        className="grid size-7 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
      >
        <CloseIcon className="size-3.5" />
      </button>
    </div>
  )
}

/** Shows a transient message. Requires a `ToastProvider` above the caller. */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}
