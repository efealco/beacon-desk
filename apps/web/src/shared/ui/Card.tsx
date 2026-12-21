import type { HTMLAttributes } from 'react'
import { cn } from './cn'

/** A bordered surface. Use it to group related content; nest Cards sparingly. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-xl border border-border bg-surface shadow-card', className)}
      {...props}
    />
  )
}
