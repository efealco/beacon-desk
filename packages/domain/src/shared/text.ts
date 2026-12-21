import { validationError } from './errors'

export interface TextRule {
  readonly field: string
  readonly code: string
  readonly min: number
  readonly max: number
}

/** Trims `value` and enforces its length, throwing a validation `AppError` otherwise. */
export function requireText(value: string, rule: TextRule): string {
  const text = value.trim()
  if (text.length < rule.min || text.length > rule.max) {
    throw validationError(
      rule.code,
      `${rule.field} must be between ${rule.min} and ${rule.max} characters.`,
      { field: rule.field, min: rule.min, max: rule.max },
    )
  }
  return text
}
