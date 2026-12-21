import type { Role, User } from '@beacon/domain'

/** A person's place in one organization: who they are, what they may do, and since when. */
export interface Member {
  readonly user: User
  readonly role: Role
  readonly joinedAt: Date
}
