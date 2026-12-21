import { requireText } from '../shared/text'
import { validationError } from '../shared/errors'
import type { OrganizationId, SessionId, UserId } from '../shared/ids'
import type { Role } from './role'

export interface User {
  readonly id: UserId
  readonly email: string
  readonly name: string
  readonly passwordHash: string
  readonly createdAt: Date
}

export interface Organization {
  readonly id: OrganizationId
  readonly name: string
  /** URL-safe unique handle, e.g. `lumen-labs`. */
  readonly slug: string
  readonly createdAt: Date
}

export interface Membership {
  readonly organizationId: OrganizationId
  readonly userId: UserId
  readonly role: Role
  readonly createdAt: Date
}

/** A signed-in browser. Only the SHA-256 of the bearer token is stored. */
export interface Session {
  readonly id: SessionId
  readonly tokenHash: string
  readonly userId: UserId
  readonly organizationId: OrganizationId
  readonly createdAt: Date
  readonly expiresAt: Date
}

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

export const isSessionExpired = (session: Session, now: Date): boolean =>
  session.expiresAt.getTime() <= now.getTime()

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase()
  if (!EMAIL_PATTERN.test(normalized) || normalized.length > 254) {
    throw validationError('user.invalid_email', 'Enter a valid email address.', { field: 'email' })
  }
  return normalized
}

export const normalizeDisplayName = (name: string): string =>
  requireText(name, { field: 'name', code: 'user.invalid_name', min: 1, max: 120 })
