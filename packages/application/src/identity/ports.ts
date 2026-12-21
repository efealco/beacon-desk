import type {
  Membership,
  Organization,
  OrganizationId,
  Session,
  SessionId,
  User,
  UserId,
} from '@beacon/domain'

export interface UserRepository {
  findById(id: UserId): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  findManyByIds(ids: readonly UserId[]): Promise<readonly User[]>
  insert(user: User): Promise<void>
}

export interface OrganizationRepository {
  findById(id: OrganizationId): Promise<Organization | null>
  /** Slugs are globally unique, so this lookup is not tenant-scoped. */
  findBySlug(slug: string): Promise<Organization | null>
  insert(organization: Organization): Promise<void>
}

export interface MembershipRepository {
  find(organizationId: OrganizationId, userId: UserId): Promise<Membership | null>
  listForUser(userId: UserId): Promise<readonly Membership[]>
  listForOrganization(organizationId: OrganizationId): Promise<readonly Membership[]>
  insert(membership: Membership): Promise<void>
  /** Persists the membership's role. */
  update(membership: Membership): Promise<void>
  delete(organizationId: OrganizationId, userId: UserId): Promise<void>
}

export interface SessionRepository {
  findByTokenHash(tokenHash: string): Promise<Session | null>
  insert(session: Session): Promise<void>
  delete(id: SessionId): Promise<void>
  /** Revokes every session a user holds in one organization. */
  deleteForMember(organizationId: OrganizationId, userId: UserId): Promise<void>
}
