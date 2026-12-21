import {
  slaStatus,
  SLA_TARGETS,
  type SlaTarget,
  type SlaTargetStatus,
  type Ticket,
} from '@beacon/domain'
import type { AppEvent } from '../events/app-event'
import type { ApplicationDependencies } from '../dependencies'
import type { Repositories } from '../ports/unit-of-work'
import { loadPolicyTable } from './policy-table'
import type { SlaNotificationLevel, SlaPolicyTable } from './ports'

/** Upper bound of tickets examined per run. The oldest open tickets are examined first. */
export const SLA_SCAN_BATCH_SIZE = 500

/**
 * Finds running SLA targets that are at risk or breached and emits one event per ticket,
 * target and level. Notifications are recorded in the same transaction, so restarts and
 * overlapping runs do not repeat them. Returns the number of events emitted.
 */
export class SlaScan {
  constructor(private readonly deps: ApplicationDependencies) {}

  async execute(): Promise<number> {
    const now = this.deps.clock.now()
    const emitted = await this.deps.uow.run((repos) => this.collect(repos, now))
    for (const event of emitted) this.deps.events.publish(event)
    return emitted.length
  }

  private async collect(repos: Repositories, now: Date): Promise<AppEvent[]> {
    const tickets = await repos.sla.listOpenTicketsForScan(SLA_SCAN_BATCH_SIZE)
    const tables = new Map<string, SlaPolicyTable>()
    const events: AppEvent[] = []

    for (const ticket of tickets) {
      const table = await this.tableFor(repos, tables, ticket, now)
      const sla = slaStatus(ticket, table[ticket.priority], now)
      for (const target of SLA_TARGETS) {
        const event = await this.notifyIfNeeded(repos, ticket, target, sla[target], now)
        if (event) events.push(event)
      }
    }
    return events
  }

  private async tableFor(
    repos: Repositories,
    tables: Map<string, SlaPolicyTable>,
    ticket: Ticket,
    now: Date,
  ): Promise<SlaPolicyTable> {
    const cached = tables.get(ticket.organizationId)
    if (cached) return cached
    const table = await loadPolicyTable(repos.sla, ticket.organizationId, now)
    tables.set(ticket.organizationId, table)
    return table
  }

  private async notifyIfNeeded(
    repos: Repositories,
    ticket: Ticket,
    target: SlaTarget,
    status: SlaTargetStatus,
    now: Date,
  ): Promise<AppEvent | null> {
    // Only running targets warn. A completed target is already settled.
    if (status.completedAt !== null) return null
    const level = levelOf(status.state)
    if (!level) return null

    const fresh = await repos.sla.recordNotification({
      organizationId: ticket.organizationId,
      ticketId: ticket.id,
      target,
      level,
      notifiedAt: now,
    })
    if (!fresh) return null
    return {
      type: level === 'breached' ? 'sla.breached' : 'sla.at_risk',
      organizationId: ticket.organizationId,
      actorId: null,
      ticketId: ticket.id,
      target,
      occurredAt: now,
    }
  }
}

function levelOf(state: SlaTargetStatus['state']): SlaNotificationLevel | null {
  if (state === 'at_risk' || state === 'breached') return state
  return null
}
