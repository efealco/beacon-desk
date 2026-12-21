import { Link } from '@tanstack/react-router'
import { cn } from '../shared/ui'

/** The product mark: a ring with a light at its center, a nod to the name. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
      className={cn('size-7 shrink-0', className)}
    >
      <defs>
        <linearGradient
          id="beacon-mark"
          x1="0"
          y1="0"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="oklch(0.72 0.17 282)" />
          <stop offset="1" stopColor="oklch(0.52 0.21 275)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#beacon-mark)" />
      <circle
        cx="16"
        cy="16"
        r="7"
        fill="none"
        stroke="white"
        strokeOpacity="0.45"
        strokeWidth="2"
      />
      <circle cx="16" cy="16" r="3" fill="white" />
    </svg>
  )
}

/** Logo and wordmark, linking home. */
export function Brand({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn(
        'inline-flex items-center gap-2.5 rounded-md text-sm font-semibold tracking-tight',
        className,
      )}
    >
      <BrandMark />
      <span>Beacon Desk</span>
    </Link>
  )
}
