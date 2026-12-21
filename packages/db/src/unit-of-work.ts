import type { Repositories, UnitOfWork } from '@beacon/application'
import type { Database } from './database'
import {
  DrizzleMembershipRepository,
  DrizzleOrganizationRepository,
  DrizzleSessionRepository,
  DrizzleUserRepository,
} from './repositories/identity-repositories'
import { DrizzleTicketMessageRepository } from './repositories/ticket-message-repository'
import { DrizzleTicketRepository } from './repositories/ticket-repository'
import { DrizzleKnowledgeArticleRepository } from './repositories/knowledge-article-repository'
import { DrizzleSlaRepository } from './repositories/sla-repository'
import { DrizzleAnalyticsReader } from './repositories/analytics-repository'
import {
  DrizzleAiSuggestionRepository,
  DrizzleAiUsageRepository,
} from './repositories/ai-repositories'
import { DrizzleAuditEventRepository } from './repositories/audit-repository'

/** Binds every repository to one executor (the root db or a transaction). */
export function createRepositories(db: Database): Repositories {
  return {
    organizations: new DrizzleOrganizationRepository(db),
    users: new DrizzleUserRepository(db),
    memberships: new DrizzleMembershipRepository(db),
    sessions: new DrizzleSessionRepository(db),
    tickets: new DrizzleTicketRepository(db),
    ticketMessages: new DrizzleTicketMessageRepository(db),
    knowledge: new DrizzleKnowledgeArticleRepository(db),
    sla: new DrizzleSlaRepository(db),
    aiSuggestions: new DrizzleAiSuggestionRepository(db),
    aiUsage: new DrizzleAiUsageRepository(db),
    auditEvents: new DrizzleAuditEventRepository(db),
    analytics: new DrizzleAnalyticsReader(db),
  }
}

export class DrizzleUnitOfWork implements UnitOfWork {
  constructor(private readonly db: Database) {}

  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) => work(createRepositories(tx)))
  }
}
