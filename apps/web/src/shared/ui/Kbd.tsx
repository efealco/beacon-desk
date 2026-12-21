import type { ReactNode } from 'react'

/** A keyboard key label, for shortcut hints. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border-strong bg-surface-raised px-1 font-mono text-[0.7rem] font-medium text-fg-muted shadow-[0_1px_0] shadow-border">
      {children}
    </kbd>
  )
}
