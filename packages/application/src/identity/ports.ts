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
  insert(user: User): Promise<void>
}

export interface OrganizationRepository {
  findById(id: OrganizationId): Promise<Organization | null>
  insert(organization: Organization): Promise<void>
}

export interface MembershipRepository {
  find(organizationId: OrganizationId, userId: UserId): Promise<Membership | null>
  listForUser(userId: UserId): Promise<readonly Membership[]>
  insert(membership: Membership): Promise<void>
}

export interface SessionRepository {
  findByTokenHash(tokenHash: string): Promise<Session | null>
  insert(session: Session): Promise<void>
  delete(id: SessionId): Promise<void>
}
