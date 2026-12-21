import { useEffect } from 'react'

export type InboxKeyAction =
  | { readonly type: 'move'; readonly index: number }
  | { readonly type: 'open' }
  | { readonly type: 'focus-search' }
  | { readonly type: 'compose' }

interface KeyContext {
  readonly key: string
  readonly modifier: boolean
  /** True when the key event came from a text field, select or editable region. */
  readonly fromEditable: boolean
  /** True when focus is on a link or button, which keep their own Enter behaviour. */
  readonly fromControl?: boolean
  readonly activeIndex: number
  readonly count: number
}

/** Pure mapping from a key press to an inbox action. Returns null when the key is not ours. */
export function resolveInboxKey(context: KeyContext): InboxKeyAction | null {
  if (context.modifier || context.fromEditable) return null
  const last = context.count - 1
  switch (context.key) {
    case 'j':
      if (last < 0) return null
      return { type: 'move', index: Math.min(context.activeIndex + 1, last) }
    case 'k':
      if (last < 0) return null
      return { type: 'move', index: Math.max(context.activeIndex - 1, 0) }
    case 'Enter':
      if (context.fromControl) return null
      return last >= 0 && context.activeIndex >= 0 ? { type: 'open' } : null
    case '/':
      return { type: 'focus-search' }
    case 'c':
      return { type: 'compose' }
    default:
      return null
  }
}

function isControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && ['A', 'BUTTON'].includes(target.tagName)
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

/** Wires the inbox shortcuts to the window: j/k move, Enter opens, / searches, c composes. */
export function useInboxKeyboard({
  activeIndex,
  count,
  onAction,
  enabled = true,
}: {
  readonly activeIndex: number
  readonly count: number
  readonly onAction: (action: InboxKeyAction) => void
  readonly enabled?: boolean
}) {
  useEffect(() => {
    if (!enabled) return
    const handler = (event: KeyboardEvent) => {
      const action = resolveInboxKey({
        key: event.key,
        modifier: event.metaKey || event.ctrlKey || event.altKey,
        fromEditable: isEditable(event.target),
        fromControl: isControl(event.target),
        activeIndex,
        count,
      })
      if (!action) return
      event.preventDefault()
      onAction(action)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [activeIndex, count, enabled, onAction])
}
