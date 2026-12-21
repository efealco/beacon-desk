import type {
  OrganizationId,
  SlaPolicy,
  SlaTarget,
  Ticket,
  TicketPriority,
  TicketId,
} from '@beacon/domain'

/** Level of a notification the scan already emitted. Each level is emitted once per target. */
export type SlaNotificationLevel = 'at_risk' | 'breached'

export interface SlaNotification {
  readonly organizationId: OrganizationId
  readonly ticketId: TicketId
  readonly target: SlaTarget
  readonly level: SlaNotificationLevel
  readonly notifiedAt: Date
}

export interface SlaRepository {
  /** Stored policies of one organization. Priorities without a row fall back to defaults. */
  listPolicies(organizationId: OrganizationId): Promise<readonly SlaPolicy[]>
  /** Inserts or replaces the rows keyed by organization and priority. */
  upsertPolicies(policies: readonly SlaPolicy[]): Promise<void>
  /** Records a notification. Returns false when that ticket, target and level was already recorded. */
  recordNotification(notification: SlaNotification): Promise<boolean>
  /**
   * Cross-tenant, system-only read for the `sla.scan` job: open tickets of every organization,
   * oldest first. Never reachable from request handlers.
   */
  listOpenTicketsForScan(limit: number): Promise<readonly Ticket[]>
}

/** Full policy table of one organization, keyed by priority. */
export type SlaPolicyTable = Readonly<Record<TicketPriority, SlaPolicy>>
