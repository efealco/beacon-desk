import { asSessionId, SESSION_TTL_MS, type OrganizationId, type UserId } from '@beacon/domain'
import type { ApplicationDependencies } from '../dependencies'
import type { SessionRepository } from './ports'

export interface IssuedSession {
  /** Shown to the client once; only its hash is stored. */
  readonly token: string
  readonly expiresAt: Date
}

/** Creates a session row for a user in one organization. Shared by sign-in and sign-up. */
export async function issueSession(
  deps: Pick<ApplicationDependencies, 'clock' | 'ids' | 'sessionTokens'>,
  sessions: SessionRepository,
  userId: UserId,
  organizationId: OrganizationId,
): Promise<IssuedSession> {
  const token = deps.sessionTokens.generate()
  const now = deps.clock.now()
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS)
  await sessions.insert({
    id: asSessionId(deps.ids.next()),
    tokenHash: await deps.sessionTokens.hash(token),
    userId,
    organizationId,
    createdAt: now,
    expiresAt,
  })
  return { token, expiresAt }
}
