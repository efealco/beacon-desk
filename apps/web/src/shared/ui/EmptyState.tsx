import type { ReactNode } from 'react'
import { cn } from './cn'

interface EmptyStateProps {
  readonly title: string
  readonly description?: ReactNode
  readonly icon?: ReactNode
  readonly action?: ReactNode
  readonly className?: string
}

/** Explains an empty list and offers the next step. */
export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-14 text-center', className)}>
      {icon ? (
        <div className="grid size-11 place-items-center rounded-xl bg-accent-subtle text-accent">
          {icon}
        </div>
      ) : null}
      <h2 className="text-sm font-semibold">{title}</h2>
      {description ? <div className="max-w-sm text-sm text-fg-muted">{description}</div> : null}
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}
