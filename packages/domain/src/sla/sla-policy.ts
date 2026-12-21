import { validationError } from '../shared/errors'
import { TICKET_PRIORITIES, type TicketPriority } from '../tickets/ticket'
import type { OrganizationId } from '../shared/ids'

/**
 * Response and resolution targets per priority, in elapsed minutes. Business hours are
 * deliberately out of scope: a target runs from ticket creation, around the clock.
 */
export interface SlaTargets {
  readonly firstResponseMinutes: number
  readonly resolutionMinutes: number
}

export interface SlaPolicy extends SlaTargets {
  readonly organizationId: OrganizationId
  readonly priority: TicketPriority
  readonly updatedAt: Date
}

/** Bounds for one target: at least one minute, at most one year. */
export const SLA_MINUTES = { min: 1, max: 525_600 } as const

/** Defaults used when an organization has no stored policy and for new organizations. */
export const DEFAULT_SLA_TARGETS: Readonly<Record<TicketPriority, SlaTargets>> = {
  urgent: { firstResponseMinutes: 30, resolutionMinutes: 4 * 60 },
  high: { firstResponseMinutes: 2 * 60, resolutionMinutes: 24 * 60 },
  normal: { firstResponseMinutes: 8 * 60, resolutionMinutes: 3 * 24 * 60 },
  low: { firstResponseMinutes: 24 * 60, resolutionMinutes: 7 * 24 * 60 },
}

/** Builds the full policy table for one organization from the defaults. */
export function defaultSlaPolicies(organizationId: OrganizationId, now: Date): SlaPolicy[] {
  return TICKET_PRIORITIES.map((priority) => ({
    organizationId,
    priority,
    ...DEFAULT_SLA_TARGETS[priority],
    updatedAt: now,
  }))
}

/** Validates the targets of one priority. Throws `sla.invalid_target` with the field name. */
export function assertSlaTargets(targets: SlaTargets): SlaTargets {
  for (const field of ['firstResponseMinutes', 'resolutionMinutes'] as const) {
    const value = targets[field]
    if (!Number.isInteger(value) || value < SLA_MINUTES.min || value > SLA_MINUTES.max) {
      throw validationError(
        'sla.invalid_target',
        `${field} must be a whole number of minutes between ${SLA_MINUTES.min} and ${SLA_MINUTES.max}.`,
        { field, value },
      )
    }
  }
  if (targets.firstResponseMinutes > targets.resolutionMinutes) {
    throw validationError(
      'sla.invalid_target',
      'The first response target cannot be longer than the resolution target.',
      { field: 'firstResponseMinutes', value: targets.firstResponseMinutes },
    )
  }
  return targets
}
