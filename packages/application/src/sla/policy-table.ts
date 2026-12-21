import {
  defaultSlaPolicies,
  TICKET_PRIORITIES,
  type OrganizationId,
  type SlaPolicy,
  type TicketPriority,
} from '@beacon/domain'
import type { SlaPolicyTable } from './ports'
import type { SlaRepository } from './ports'

/** Loads the policy for every priority, filling missing rows with the defaults. */
export async function loadPolicyTable(
  sla: SlaRepository,
  organizationId: OrganizationId,
  now: Date,
): Promise<SlaPolicyTable> {
  const stored = new Map((await sla.listPolicies(organizationId)).map((p) => [p.priority, p]))
  const defaults = new Map(defaultSlaPolicies(organizationId, now).map((p) => [p.priority, p]))
  const entries = TICKET_PRIORITIES.map((priority): [TicketPriority, SlaPolicy] => [
    priority,
    stored.get(priority) ?? (defaults.get(priority) as SlaPolicy),
  ])
  return Object.fromEntries(entries) as SlaPolicyTable
}
