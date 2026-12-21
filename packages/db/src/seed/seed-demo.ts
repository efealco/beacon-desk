import { eq } from 'drizzle-orm'
import {
  asOrganizationId,
  asTicketId,
  asTicketMessageId,
  asUserId,
  isStaff,
  defaultSlaPolicies,
  openTicket,
  writeMessage,
  type Role,
} from '@beacon/domain'
import type { Clock, PasswordHasher } from '@beacon/application'
import type { Database } from '../database'
import { organizations } from '../schema'
import { createRepositories } from '../unit-of-work'
import { seedDemoArticles } from './demo-knowledge'
import { seedDemoHistory } from './demo-history'
import {
  DEMO_MESSAGES,
  DEMO_ORGANIZATION,
  DEMO_PASSWORD,
  DEMO_PERSONAS,
  DEMO_TICKETS,
  type DemoMessage,
  type DemoTicket,
} from './demo-data'

const minutesAgo = (now: Date, minutes: number): Date => new Date(now.getTime() - minutes * 60_000)

/** The earliest public reply written by staff, or null when nobody has answered yet. */
function firstStaffReplyAge(messages: readonly DemoMessage[], roles: ReadonlyMap<string, Role>) {
  const ages = messages
    .filter((m) => m.visibility === 'public' && isStaff(roles.get(m.author) ?? 'requester'))
    .map((m) => m.ageMinutes)
  return ages.length > 0 ? Math.max(...ages) : null
}

function seedTicket(
  seed: DemoTicket,
  messages: readonly DemoMessage[],
  now: Date,
  roles: ReadonlyMap<string, Role>,
) {
  const organizationId = asOrganizationId(DEMO_ORGANIZATION.id)
  const createdAt = minutesAgo(now, seed.ageMinutes)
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
  const firstReplyAge = firstStaffReplyAge(messages, roles)
  return {
    ...ticket,
    status: seed.status,
    assigneeId: seed.assignee ? asUserId(seed.assignee) : null,
    firstResponseAt: firstReplyAge === null ? null : minutesAgo(now, firstReplyAge),
    resolvedAt:
      seed.resolvedAgeMinutes === undefined ? null : minutesAgo(now, seed.resolvedAgeMinutes),
  }
}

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

  const roles = new Map(DEMO_PERSONAS.map((p) => [p.id, p.role] as const))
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
      const messages = DEMO_MESSAGES.filter((m) => m.ticket === seed.id)
      await repos.tickets.insert(seedTicket(seed, messages, now, roles))
    }

    for (const message of DEMO_MESSAGES) {
      await repos.ticketMessages.insert(
        writeMessage(
          {
            id: asTicketMessageId(message.id),
            organizationId,
            ticketId: asTicketId(message.ticket),
            authorId: asUserId(message.author),
            visibility: message.visibility,
            body: message.body,
          },
          minutesAgo(now, message.ageMinutes),
        ),
      )
    }

    await repos.sla.upsertPolicies(defaultSlaPolicies(organizationId, now))
    await seedDemoArticles(repos, now)
    await seedDemoHistory(tx, now)
  })
  return true
}
