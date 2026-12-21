import type { Member } from '@beacon/application'
import { presentUser } from './presenters'

/** A member as the API shows it. The password hash never leaves the domain. */
export const presentMember = (member: Member) => ({
  user: presentUser(member.user),
  role: member.role,
  joinedAt: member.joinedAt.toISOString(),
})
