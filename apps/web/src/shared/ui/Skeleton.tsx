import { cn } from './cn'

/** A placeholder block shown while content loads. Hidden from assistive tech. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-surface-hover', className)}
    />
  )
}
