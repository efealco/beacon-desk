import { cn } from './cn'

export type AvatarSize = 'sm' | 'md' | 'lg'

const SIZES: Record<AvatarSize, string> = {
  sm: 'size-6 text-[0.65rem]',
  md: 'size-8 text-xs',
  lg: 'size-10 text-sm',
}

/** Up to two initials from a display name. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.charAt(0) ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.charAt(0) ?? '') : ''
  return (first + last).toUpperCase() || '?'
}

/** A stable hue (0-359) for a name, so the same person always gets the same color. */
export function hueFromName(name: string): number {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % 360
}

/**
 * Initials in a circle. The color is derived from the name's hue in oklch, with a
 * light-dark() pair so it stays legible in both themes. Decorative: the name should be
 * present as text next to it.
 */
export function Avatar({
  name,
  size = 'md',
  className,
}: {
  name: string
  size?: AvatarSize
  className?: string
}) {
  const hue = hueFromName(name)
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-semibold',
        SIZES[size],
        className,
      )}
      style={{
        backgroundColor: `light-dark(oklch(0.92 0.05 ${hue}), oklch(0.36 0.07 ${hue}))`,
        color: `light-dark(oklch(0.34 0.1 ${hue}), oklch(0.93 0.04 ${hue}))`,
      }}
    >
      {initialsOf(name)}
    </span>
  )
}
