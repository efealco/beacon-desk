import { eq } from 'drizzle-orm'
import { asOrganizationId, asTicketId, asUserId, openTicket } from '@beacon/domain'
import type { Clock, PasswordHasher } from '@beacon/application'
import type { Database } from '../database'
import { organizations } from '../schema'
import { createRepositories } from '../unit-of-work'
import { DEMO_ORGANIZATION, DEMO_PASSWORD, DEMO_PERSONAS, DEMO_TICKETS } from './demo-data'

export interface SeedDependencies {
  readonly passwords: PasswordHasher
  readonly clock: Clock
}

/**
 * Inserts the demo workspace once. Goes through domain factories and repositories, so
 * seeded rows obey the same invariants as rows created through the API.
 * Returns false when the workspace already exists.
 */
export async function seedDemoData(db: Database, deps: SeedDependencies): Promise<boolean> {
  const [existing] = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, DEMO_ORGANIZATION.id))
  if (existing) return false

  const now = deps.clock.now()
  const passwordHash = await deps.passwords.hash(DEMO_PASSWORD)
  const organizationId = asOrganizationId(DEMO_ORGANIZATION.id)

  await db.transaction(async (tx) => {
    const repos = createRepositories(tx)
    await repos.organizations.insert({ ...DEMO_ORGANIZATION, id: organizationId, createdAt: now })

    for (const persona of DEMO_PERSONAS) {
      const userId = asUserId(persona.id)
      await repos.users.insert({
        id: userId,
        email: persona.email,
        name: persona.name,
        passwordHash,
        createdAt: now,
      })
      await repos.memberships.insert({ organizationId, userId, role: persona.role, createdAt: now })
    }

    for (const seed of DEMO_TICKETS) {
      const createdAt = new Date(now.getTime() - seed.ageMinutes * 60_000)
      const ticket = openTicket(
        {
          id: asTicketId(seed.id),
          organizationId,
          requesterId: asUserId(seed.requester),
          subject: seed.subject,
          description: seed.description,
          priority: seed.priority,
        },
        createdAt,
      )
      await repos.tickets.insert({
        ...ticket,
        status: seed.status,
        assigneeId: seed.assignee ? asUserId(seed.assignee) : null,
      })
    }
  })
  return true
}
