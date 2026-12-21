import { describe, expect, it } from 'vitest'
import { assertStrongPassword } from './password-policy'

const email = 'ada@lumen.example'

describe('assertStrongPassword', () => {
  it('accepts a password of 10 characters or more that differs from the email', () => {
    expect(() => assertStrongPassword('correct horse', email)).not.toThrow()
  })

  it('rejects passwords shorter than 10 characters', () => {
    expect(() => assertStrongPassword('123456789', email)).toThrowError(
      expect.objectContaining({ kind: 'validation', code: 'user.weak_password' }),
    )
  })

  it('rejects passwords longer than 1024 characters', () => {
    expect(() => assertStrongPassword('a'.repeat(1025), email)).toThrowError(
      expect.objectContaining({ code: 'user.weak_password' }),
    )
    expect(() => assertStrongPassword('a'.repeat(1024), email)).not.toThrow()
  })

  it('rejects a password equal to the email, ignoring case and surrounding spaces', () => {
    expect(() => assertStrongPassword('ADA@lumen.example', email)).toThrowError(
      expect.objectContaining({ code: 'user.weak_password' }),
    )
    expect(() => assertStrongPassword(' ada@lumen.example ', email)).toThrowError(
      expect.objectContaining({ code: 'user.weak_password' }),
    )
  })
})
