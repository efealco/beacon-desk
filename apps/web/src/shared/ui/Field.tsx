import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { cn } from './cn'

/** Shared look for text inputs, textareas and selects. */
export const CONTROL =
  'w-full rounded-lg border border-border-strong/60 bg-surface px-3 py-2 text-sm text-fg shadow-sm placeholder:text-fg-subtle ' +
  'transition-colors hover:border-border-strong focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/25'

interface FieldShellProps {
  readonly label: string
  readonly hint?: ReactNode
  readonly children: (id: string) => ReactNode
}

/** A label, the control and an optional hint, wired together by id. */
export function FieldShell({ label, hint, children }: FieldShellProps) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-fg">
        {label}
      </label>
      {children(id)}
      {hint ? <p className="text-xs text-fg-subtle">{hint}</p> : null}
    </div>
  )
}

export function TextField({
  label,
  hint,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode }) {
  return (
    <FieldShell label={label} hint={hint}>
      {(id) => <input id={id} className={cn(CONTROL, className)} {...props} />}
    </FieldShell>
  )
}

export function TextAreaField({
  label,
  hint,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: ReactNode }) {
  return (
    <FieldShell label={label} hint={hint}>
      {(id) => <textarea id={id} className={cn(CONTROL, 'min-h-28', className)} {...props} />}
    </FieldShell>
  )
}
