import { validationError } from '../shared/errors'

export const PASSWORD_LENGTH = { min: 10, max: 1024 } as const

/**
 * Minimum policy for every password the system accepts. Length is the only complexity rule:
 * it is the one NIST SP 800-63B recommends. The password must not repeat the email address.
 */
export function assertStrongPassword(password: string, email: string): void {
  const tooShort = password.length < PASSWORD_LENGTH.min
  const tooLong = password.length > PASSWORD_LENGTH.max
  const isEmail = password.trim().toLowerCase() === email.trim().toLowerCase()
  if (tooShort || tooLong || isEmail) {
    throw validationError(
      'user.weak_password',
      `Password must be ${PASSWORD_LENGTH.min} to ${PASSWORD_LENGTH.max} characters and must not be your email address.`,
      { field: 'password', min: PASSWORD_LENGTH.min, max: PASSWORD_LENGTH.max },
    )
  }
}
