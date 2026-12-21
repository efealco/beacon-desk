import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react'
import { CloseIcon } from './icons'
import { cn } from './cn'

/** Opens a native dialog as modal; falls back to the attribute where showModal is missing (jsdom). */
function openDialog(dialog: HTMLDialogElement): void {
  if (typeof dialog.showModal === 'function') dialog.showModal()
  else dialog.setAttribute('open', '')
}

/** Closes a dialog and always fires `close`, so the component sees every close path. */
function closeDialog(dialog: HTMLDialogElement): void {
  if (typeof dialog.close === 'function') {
    dialog.close()
    return
  }
  dialog.removeAttribute('open')
  dialog.dispatchEvent(new Event('close'))
}

export interface DialogProps {
  readonly open: boolean
  readonly onClose: () => void
  readonly title: string
  readonly description?: string
  /** `start` renders a full-height side drawer (used for mobile navigation). */
  readonly placement?: 'center' | 'start'
  readonly className?: string
  readonly children: ReactNode
}

/**
 * A modal built on the native <dialog>: the browser provides the focus trap, Escape and
 * the inert background. This component adds focus restoration, a labelled heading,
 * backdrop-click dismissal and a close button.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  placement = 'center',
  className,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const returnFocusTo = useRef<HTMLElement | null>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      returnFocusTo.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null
      openDialog(dialog)
    } else if (!open && dialog.open) {
      closeDialog(dialog)
    }
  }, [open])

  // Fires for Escape, the close button, and parent-driven closes alike.
  const handleClose = () => {
    onClose()
    returnFocusTo.current?.focus()
    returnFocusTo.current = null
  }

  // Clicks on the <dialog> element itself land on the backdrop: the content fills the box.
  const handleBackdropClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target === ref.current && ref.current) closeDialog(ref.current)
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={handleClose}
      onClick={handleBackdropClick}
      className={cn(
        'overflow-visible border border-border bg-surface p-0 text-fg shadow-overlay',
        placement === 'center' &&
          'm-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg rounded-2xl open:animate-rise-in',
        placement === 'start' &&
          'm-0 h-dvh max-h-none w-72 max-w-[85vw] rounded-none border-y-0 border-l-0 open:animate-slide-in-left',
        className,
      )}
    >
      <div className={cn('flex flex-col gap-5 p-6', placement === 'start' && 'h-full')}>
        <header className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="text-sm text-fg-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              if (ref.current) closeDialog(ref.current)
            }}
            className="-m-1.5 grid size-8 shrink-0 place-items-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
          >
            <CloseIcon className="size-4" />
          </button>
        </header>
        {open ? children : null}
      </div>
    </dialog>
  )
}
