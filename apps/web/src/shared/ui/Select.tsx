import type { SelectHTMLAttributes } from 'react'
import { ChevronDownIcon } from './icons'
import { cn } from './cn'
import { FieldShell, CONTROL } from './Field'

export interface SelectOption {
  readonly value: string
  readonly label: string
}

/** A native <select> with the design system's look. Keeps the browser's keyboard and mobile UI. */
export function SelectField({
  label,
  hint,
  options,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  readonly label: string
  readonly hint?: string
  readonly options: readonly SelectOption[]
}) {
  return (
    <FieldShell label={label} hint={hint}>
      {(id) => (
        <div className="relative">
          <select id={id} className={cn(CONTROL, 'appearance-none pr-9', className)} {...props}>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-subtle" />
        </div>
      )}
    </FieldShell>
  )
}
