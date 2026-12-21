import { and, asc, eq, inArray } from 'drizzle-orm'
import {
  asOrganizationId,
  asSessionId,
  asUserId,
  type OrganizationId,
  type Membership,
  type Organization,
  type Session,
  type User,
  type UserId,
} from '@beacon/domain'
import type {
  MembershipRepository,
  OrganizationRepository,
  SessionRepository,
  UserRepository,
} from '@beacon/application'
import type { Database } from '../database'
import { memberships, organizations, sessions, users } from '../schema'

const toOrganization = (row: typeof organizations.$inferSelect): Organization => ({
  ...row,
  id: asOrganizationId(row.id),
})
const toUser = (row: typeof users.$inferSelect): User => ({ ...row, id: asUserId(row.id) })
const toMembership = (row: typeof memberships.$inferSelect): Membership => ({
  ...row,
  organizationId: asOrganizationId(row.organizationId),
  userId: asUserId(row.userId),
})
const toSession = (row: typeof sessions.$inferSelect): Session => ({
  ...row,
  id: asSessionId(row.id),
  userId: asUserId(row.userId),
  organizationId: asOrganizationId(row.organizationId),
})

export class DrizzleOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string) {
    const [row] = await this.db.select().from(organizations).where(eq(organizations.id, id))
    return row ? toOrganization(row) : null
  }

  async findBySlug(slug: string) {
    const [row] = await this.db.select().from(organizations).where(eq(organizations.slug, slug))
    return row ? toOrganization(row) : null
  }

  async insert(organization: Organization) {
    await this.db.insert(organizations).values(organization)
  }
}

export class DrizzleUserRepository implements UserRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string) {
    const [row] = await this.db.select().from(users).where(eq(users.id, id))
    return row ? toUser(row) : null
  }

  async findByEmail(email: string) {
    const [row] = await this.db.select().from(users).where(eq(users.email, email))
    return row ? toUser(row) : null
  }

  async findManyByIds(ids: readonly UserId[]) {
    if (ids.length === 0) return []
    const rows = await this.db
      .select()
      .from(users)
      .where(inArray(users.id, [...ids]))
    return rows.map(toUser)
  }

  async insert(user: User) {
    await this.db.insert(users).values(user)
  }
}

export class DrizzleMembershipRepository implements MembershipRepository {
  constructor(private readonly db: Database) {}

  async find(organizationId: string, userId: string) {
    const [row] = await this.db
      .select()
      .from(memberships)
      .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, userId)))
    return row ? toMembership(row) : null
  }

  async listForUser(userId: string) {
    const rows = await this.db
      .select()
      .from(memberships)
      .where(eq(memberships.userId, userId))
      .orderBy(asc(memberships.createdAt))
    return rows.map(toMembership)
  }

  async listForOrganization(organizationId: OrganizationId) {
    const rows = await this.db
      .select()
      .from(memberships)
      .where(eq(memberships.organizationId, organizationId))
      .orderBy(asc(memberships.createdAt))
    return rows.map(toMembership)
  }

  async insert(membership: Membership) {
    await this.db.insert(memberships).values(membership)
  }

  async update(membership: Membership) {
    await this.db
      .update(memberships)
      .set({ role: membership.role })
      .where(
        and(
          eq(memberships.organizationId, membership.organizationId),
          eq(memberships.userId, membership.userId),
        ),
      )
  }

  async delete(organizationId: OrganizationId, userId: UserId) {
    await this.db
      .delete(memberships)
      .where(and(eq(memberships.organizationId, organizationId), eq(memberships.userId, userId)))
  }
}

export class DrizzleSessionRepository implements SessionRepository {
  constructor(private readonly db: Database) {}

  async findByTokenHash(tokenHash: string) {
    const [row] = await this.db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash))
    return row ? toSession(row) : null
  }

  async insert(session: Session) {
    await this.db.insert(sessions).values(session)
  }

  async delete(id: string) {
    await this.db.delete(sessions).where(eq(sessions.id, id))
  }

  async deleteForMember(organizationId: OrganizationId, userId: UserId) {
    await this.db
      .delete(sessions)
      .where(and(eq(sessions.organizationId, organizationId), eq(sessions.userId, userId)))
  }
}
