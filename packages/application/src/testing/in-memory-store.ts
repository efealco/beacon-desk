import type {
  AuditEvent,
  AiSuggestion,
  KnowledgeArticle,
  Membership,
  Organization,
  Session,
  SlaPolicy,
  Ticket,
  TicketMessage,
  User,
} from '@beacon/domain'
import type { Repositories, UnitOfWork } from '../ports/unit-of-work'
import type { KnowledgeArticleRepository } from '../knowledge/ports'
import type { SlaNotification, SlaRepository } from '../sla/ports'
import { inMemoryKnowledgeRepository } from './in-memory-knowledge'
import { inMemoryAnalyticsReader } from './in-memory-analytics'
import {
  inMemoryAiSuggestionRepository,
  inMemoryAiUsageRepository,
  type AiUsageRow,
} from './in-memory-ai'
import { toPage, type CursorPosition } from '../shared/pagination'

/** Plain in-memory tables. Add a map when a module adds a repository. */
export interface InMemoryTables {
  organizations: Map<string, Organization>
  users: Map<string, User>
  memberships: Map<string, Membership>
  sessions: Map<string, Session>
  tickets: Map<string, Ticket>
  ticketMessages: Map<string, TicketMessage>
  knowledge: Map<string, KnowledgeArticle>
  slaPolicies: Map<string, SlaPolicy>
  slaNotifications: Map<string, SlaNotification>
  aiSuggestions: Map<string, AiSuggestion>
  aiUsage: AiUsageRow[]
  auditEvents: AuditEvent[]
}

export const emptyTables = (): InMemoryTables => ({
  organizations: new Map(),
  users: new Map(),
  memberships: new Map(),
  sessions: new Map(),
  tickets: new Map(),
  ticketMessages: new Map(),
  knowledge: new Map(),
  slaPolicies: new Map(),
  slaNotifications: new Map(),
  aiSuggestions: new Map(),
  aiUsage: [],
  auditEvents: [],
})

const membershipKey = (organizationId: string, userId: string) => `${organizationId}:${userId}`
const policyKey = (organizationId: string, priority: string) => `${organizationId}:${priority}`
const notificationKey = (n: SlaNotification) =>
  `${n.organizationId}:${n.ticketId}:${n.target}:${n.level}`
const newestFirst = (a: Ticket, b: Ticket) =>
  b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id)
/** True when `row` sorts strictly after the cursor in newest-first order. */
const isPastCursor = (row: Ticket, cursor: CursorPosition) =>
  row.createdAt.getTime() < cursor.createdAt.getTime() ||
  (row.createdAt.getTime() === cursor.createdAt.getTime() && row.id < cursor.id)

function repositoriesFor(t: InMemoryTables): Repositories {
  const knowledge: KnowledgeArticleRepository = inMemoryKnowledgeRepository(t.knowledge)
  const sla: SlaRepository = {
    listPolicies: async (o) => [...t.slaPolicies.values()].filter((p) => p.organizationId === o),
    upsertPolicies: async (policies) => {
      for (const policy of policies)
        t.slaPolicies.set(policyKey(policy.organizationId, policy.priority), policy)
    },
    recordNotification: async (n) => {
      const key = notificationKey(n)
      if (t.slaNotifications.has(key)) return false
      t.slaNotifications.set(key, n)
      return true
    },
    listOpenTicketsForScan: async (limit) =>
      [...t.tickets.values()]
        .filter((x) => ['new', 'open', 'pending'].includes(x.status))
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id))
        .slice(0, limit),
  }
  return {
    knowledge,
    sla,
    aiSuggestions: inMemoryAiSuggestionRepository(t.aiSuggestions),
    aiUsage: inMemoryAiUsageRepository(t.aiUsage),
    auditEvents: {
      insert: async (event) => void t.auditEvents.push(event),
      list: async (q) =>
        t.auditEvents
          .filter((e) => e.organizationId === q.organizationId)
          .filter((e) => !q.action || e.action === q.action)
          .filter((e) => !q.actorId || e.actorId === q.actorId)
          .sort(
            (a, b) => b.occurredAt.getTime() - a.occurredAt.getTime() || b.id.localeCompare(a.id),
          )
          .filter(
            (e) =>
              !q.after ||
              e.occurredAt.getTime() < q.after.createdAt.getTime() ||
              (e.occurredAt.getTime() === q.after.createdAt.getTime() && e.id < q.after.id),
          )
          .slice(0, q.limit),
    },
    analytics: inMemoryAnalyticsReader(t),
    organizations: {
      findById: async (id) => t.organizations.get(id) ?? null,
      findBySlug: async (slug) =>
        [...t.organizations.values()].find((o) => o.slug === slug) ?? null,
      insert: async (o) => void t.organizations.set(o.id, o),
    },
    users: {
      findById: async (id) => t.users.get(id) ?? null,
      findByEmail: async (email) => [...t.users.values()].find((u) => u.email === email) ?? null,
      findManyByIds: async (ids) => ids.flatMap((id) => t.users.get(id) ?? []),
      insert: async (u) => void t.users.set(u.id, u),
    },
    memberships: {
      find: async (o, u) => t.memberships.get(membershipKey(o, u)) ?? null,
      listForUser: async (u) =>
        [...t.memberships.values()]
          .filter((m) => m.userId === u)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
      listForOrganization: async (o) =>
        [...t.memberships.values()]
          .filter((m) => m.organizationId === o)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
      insert: async (m) => void t.memberships.set(membershipKey(m.organizationId, m.userId), m),
      update: async (m) => void t.memberships.set(membershipKey(m.organizationId, m.userId), m),
      delete: async (o, u) => void t.memberships.delete(membershipKey(o, u)),
    },
    sessions: {
      findByTokenHash: async (h) => [...t.sessions.values()].find((s) => s.tokenHash === h) ?? null,
      insert: async (s) => void t.sessions.set(s.id, s),
      delete: async (id) => void t.sessions.delete(id),
      deleteForMember: async (o, u) => {
        for (const session of [...t.sessions.values()]) {
          if (session.organizationId === o && session.userId === u) t.sessions.delete(session.id)
        }
      },
    },
    tickets: {
      findById: async (o, id) => {
        const ticket = t.tickets.get(id)
        return ticket?.organizationId === o ? ticket : null
      },
      list: async (q) => {
        const search = q.search?.toLowerCase()
        const rows = [...t.tickets.values()]
          .filter((x) => x.organizationId === q.organizationId)
          .filter((x) => !q.requesterId || x.requesterId === q.requesterId)
          .filter((x) => !q.assigneeId || x.assigneeId === q.assigneeId)
          .filter((x) => !q.unassigned || x.assigneeId === null)
          .filter((x) => !q.status || x.status === q.status)
          .filter((x) => !q.priority || x.priority === q.priority)
          .filter(
            (x) =>
              !search ||
              x.subject.toLowerCase().includes(search) ||
              x.description.toLowerCase().includes(search),
          )
          .sort(newestFirst)
          .filter((x) => !q.after || isPastCursor(x, q.after))
        return toPage(rows.slice(0, q.limit + 1), q.limit)
      },
      insert: async (x) => void t.tickets.set(x.id, x),
      update: async (x) => void t.tickets.set(x.id, x),
    },
    ticketMessages: {
      insert: async (m) => void t.ticketMessages.set(m.id, m),
      listForTicket: async (o, ticketId, options) =>
        [...t.ticketMessages.values()]
          .filter((m) => m.organizationId === o && m.ticketId === ticketId)
          .filter((m) => options.includeInternal || m.visibility === 'public')
          .sort(
            (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
          ),
    },
  }
}

/**
 * A unit of work over in-memory tables with real rollback semantics: a failed `run`
 * restores the snapshot taken before it started.
 */
export class InMemoryUnitOfWork implements UnitOfWork {
  constructor(readonly tables: InMemoryTables = emptyTables()) {}

  async run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T> {
    const snapshot = structuredClone(this.tables)
    try {
      return await work(repositoriesFor(this.tables))
    } catch (error) {
      Object.assign(this.tables, snapshot)
      throw error
    }
  }
}
