import type { ApplicationDependencies } from './dependencies'
import { createIdentityModule } from './identity/identity-module'
import { createMembersModule } from './members/members-module'
import { createTicketsModule } from './tickets/tickets-module'
import { createKnowledgeModule } from './knowledge/knowledge-module'
import { createSlaModule } from './sla/sla-module'
import { createAiModule } from './ai/ai-module'
import { createAuditModule } from './audit/audit-module'
import { createAnalyticsModule } from './analytics/analytics-module'

/**
 * The application facade: one object per bounded module, each exposing use cases.
 * Adding a module = one line here. Delivery layers (HTTP, jobs) only ever talk to this.
 */
export function createApplication(deps: ApplicationDependencies) {
  return {
    identity: createIdentityModule(deps),
    tickets: createTicketsModule(deps),
    members: createMembersModule(deps),
    knowledge: createKnowledgeModule(deps),
    sla: createSlaModule(deps),
    ai: createAiModule(deps),
    audit: createAuditModule(deps),
    analytics: createAnalyticsModule(deps),
  }
}

export type Application = ReturnType<typeof createApplication>
