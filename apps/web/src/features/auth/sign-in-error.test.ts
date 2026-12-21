import { describe, expect, it } from 'vitest'
import { ApiError } from '../../shared/api/api-error'
import { formatWait, signInErrorMessage } from './sign-in-error'

describe('sign-in errors', () => {
  it('states the wait on a 429', () => {
    const problem = {
      type: 'about:blank',
      title: 'Too many requests',
      status: 429,
      code: 'auth.rate_limited',
      details: { retryAfterSeconds: 900 },
    }
    expect(signInErrorMessage(new ApiError(429, problem))).toBe(
      'Too many sign-in attempts. Try again in 15 minutes.',
    )
  })

  it('falls back to a generic 429 message without a wait', () => {
    expect(signInErrorMessage(new ApiError(429, undefined))).toBe(
      'Too many sign-in attempts. Try again later.',
    )
  })

  it('keeps the server detail for other errors', () => {
    const problem = {
      type: 'about:blank',
      title: 'Unauthenticated',
      status: 401,
      code: 'auth.invalid',
      detail: 'Email or password is incorrect.',
    }
    expect(signInErrorMessage(new ApiError(401, problem))).toBe('Email or password is incorrect.')
  })

  it('formats waits', () => {
    expect(formatWait(1)).toBe('1 second')
    expect(formatWait(45)).toBe('45 seconds')
    expect(formatWait(61)).toBe('2 minutes')
  })
})
