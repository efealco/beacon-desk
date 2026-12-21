import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { CheckIcon } from './icons'
import { cn } from './cn'

export interface MenuItem {
  readonly label: string
  readonly onSelect: () => void
  /** Present (true or false) makes this a radio item: it shows a check when `checked`. */
  readonly checked?: boolean
  readonly danger?: boolean
  readonly icon?: ReactNode
}

export type MenuEntry = MenuItem | 'separator'

export interface DropdownMenuProps {
  /**
   * Accessible name of the trigger and the menu. Leave it out when the trigger's visible
   * content already names it (axe flags a label that hides visible text).
   */
  readonly label?: string
  readonly trigger: ReactNode
  readonly items: readonly MenuEntry[]
  /** Horizontal edge the menu aligns to. */
  readonly align?: 'start' | 'end'
  /** Whether the menu opens below (default) or above the trigger. */
  readonly side?: 'top' | 'bottom'
  readonly className?: string
  readonly triggerClassName?: string
}

const isItem = (entry: MenuEntry): entry is MenuItem => entry !== 'separator'

/**
 * A menu button following the WAI-ARIA menu pattern: focus moves into the menu on open,
 * arrows, Home and End move between items, Escape and Tab close it (focus returns to the
 * trigger on Escape and on selection), and a pointer press outside closes it.
 */
export function DropdownMenu({
  label,
  trigger,
  items,
  align = 'end',
  side = 'bottom',
  className,
  triggerClassName,
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLSpanElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const menuId = useId()
  const triggerId = useId()

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  // Focus the checked radio item if there is one, otherwise the first item.
  useEffect(() => {
    if (!open) return
    const checkedIndex = items.findIndex((entry) => isItem(entry) && entry.checked === true)
    const preferred = checkedIndex >= 0 ? itemRefs.current[checkedIndex] : null
    ;(preferred ?? itemRefs.current.find((node) => node !== null) ?? null)?.focus()
  }, [open, items])

  const focusItem = (offset: 'next' | 'prev' | 'first' | 'last') => {
    const nodes = itemRefs.current.filter((node): node is HTMLButtonElement => node !== null)
    if (nodes.length === 0) return
    const current = nodes.indexOf(document.activeElement as HTMLButtonElement)
    const target =
      offset === 'first'
        ? 0
        : offset === 'last'
          ? nodes.length - 1
          : offset === 'next'
            ? (current + 1) % nodes.length
            : (current - 1 + nodes.length) % nodes.length
    nodes[target]?.focus()
  }

  const onMenuKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => focusItem('next'),
      ArrowUp: () => focusItem('prev'),
      Home: () => focusItem('first'),
      End: () => focusItem('last'),
      Escape: () => close(true),
      Tab: () => close(false),
    }
    const handler = keys[event.key]
    if (!handler) return
    if (event.key !== 'Tab') event.preventDefault()
    handler()
  }

  let itemIndex = 0
  return (
    <span ref={wrapperRef} className={cn('relative inline-flex', className)}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setOpen(true)
          }
        }}
        className={cn('inline-flex rounded-full outline-none', triggerClassName)}
      >
        {trigger}
      </button>
      {open ? (
        <ul
          id={menuId}
          role="menu"
          aria-label={label}
          aria-labelledby={label ? undefined : triggerId}
          onKeyDown={onMenuKeyDown}
          className={cn(
            'absolute z-50 min-w-56 rounded-xl border border-border bg-surface p-1 shadow-overlay animate-rise-in',
            side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {items.map((entry, index) => {
            if (!isItem(entry)) {
              return <li key={`sep-${index}`} role="none" className="my-1 h-px bg-border" />
            }
            const slot = itemIndex++
            const radio = entry.checked !== undefined
            return (
              <li key={`${entry.label}-${index}`} role="none">
                <button
                  ref={(node) => {
                    itemRefs.current[slot] = node
                  }}
                  type="button"
                  role={radio ? 'menuitemradio' : 'menuitem'}
                  aria-checked={radio ? entry.checked : undefined}
                  tabIndex={-1}
                  onClick={() => {
                    entry.onSelect()
                    close(true)
                  }}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm outline-none',
                    'focus-visible:bg-surface-hover hover:bg-surface-hover',
                    entry.danger ? 'text-danger' : 'text-fg',
                  )}
                >
                  <span className="grid size-4 shrink-0 place-items-center text-fg-muted">
                    {radio ? (
                      entry.checked ? (
                        <CheckIcon className="size-4 text-accent" />
                      ) : null
                    ) : (
                      entry.icon
                    )}
                  </span>
                  <span className="flex-1">{entry.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </span>
  )
}
