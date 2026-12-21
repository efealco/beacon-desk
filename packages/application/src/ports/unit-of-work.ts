import type {
  MembershipRepository,
  OrganizationRepository,
  SessionRepository,
  UserRepository,
} from '../identity/ports'
import type { TicketMessageRepository, TicketRepository } from '../tickets/ports'
import type { KnowledgeArticleRepository } from '../knowledge/ports'
import type { SlaRepository } from '../sla/ports'
import type { AiSuggestionRepository, AiUsageRepository } from '../ai/ports'
import type { AuditEventRepository } from '../audit/ports'
import type { AnalyticsReader } from '../analytics/ports'

/** Every repository, bound to one transaction. Add a field when a module adds a repository. */
export interface Repositories {
  readonly organizations: OrganizationRepository
  readonly users: UserRepository
  readonly memberships: MembershipRepository
  readonly sessions: SessionRepository
  readonly tickets: TicketRepository
  readonly ticketMessages: TicketMessageRepository
  readonly knowledge: KnowledgeArticleRepository
  readonly sla: SlaRepository
  readonly aiSuggestions: AiSuggestionRepository
  readonly aiUsage: AiUsageRepository
  readonly auditEvents: AuditEventRepository
  readonly analytics: AnalyticsReader
}

/**
 * Runs `work` in one database transaction. Use cases reach repositories only through
 * this, so a use case is atomic by construction. Publish events after `run` resolves.
 */
export interface UnitOfWork {
  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T>
}
