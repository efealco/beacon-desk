import { cloneElement, useId, type ReactElement, type ReactNode } from 'react'

/**
 * A hint shown on hover or focus. The trigger is described by the tooltip through
 * aria-describedby, so screen readers read the hint without it stealing focus.
 * The child must accept an aria-describedby prop (any native control does).
 */
export function Tooltip({
  content,
  children,
}: {
  readonly content: ReactNode
  readonly children: ReactElement<{ 'aria-describedby'?: string }>
}) {
  const id = useId()
  return (
    <span className="group relative inline-flex">
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        role="tooltip"
        id={id}
        className="pointer-events-none absolute top-full left-1/2 z-40 mt-2 -translate-x-1/2 rounded-md bg-fg px-2 py-1 text-xs whitespace-nowrap text-canvas opacity-0 shadow-sm transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {content}
      </span>
    </span>
  )
}
