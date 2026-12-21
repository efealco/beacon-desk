import type { Ticket, TicketStatus } from '../tickets/ticket'
import type { SlaPolicy } from './sla-policy'

/**
 * Share of a target that may remain before it counts as at risk. Below this share the
 * ticket is flagged `at_risk`; at or past the due instant it is `breached`.
 */
export const SLA_AT_RISK_SHARE = 0.25

export const SLA_TARGETS = ['firstResponse', 'resolution'] as const
export type SlaTarget = (typeof SLA_TARGETS)[number]

/**
 * - `on_track`: running, with more than 25% of the target left.
 * - `at_risk`: running, with less than 25% of the target left.
 * - `breached`: past the due instant while running, or completed after it.
 * - `met`: completed before the due instant.
 * - `paused`: the ticket was resolved or closed before the target was completed, so the
 *   target is no longer measured.
 */
export type SlaState = 'on_track' | 'at_risk' | 'breached' | 'met' | 'paused'

export interface SlaTargetStatus {
  readonly target: SlaTarget
  readonly state: SlaState
  readonly dueAt: Date
  /** When the milestone happened (first staff reply or resolution), or null. */
  readonly completedAt: Date | null
}

export interface TicketSla {
  readonly firstResponse: SlaTargetStatus
  readonly resolution: SlaTargetStatus
}

/** Statuses after which no further work is expected, so running targets stop. */
const SETTLED_STATUSES: readonly TicketStatus[] = ['resolved', 'closed']

/**
 * Derives the SLA state of both targets from the ticket timestamps, its policy and `now`.
 * Pure: nothing is stored, so the result is always current (ADR 0004).
 */
export function slaStatus(ticket: Ticket, policy: SlaPolicy, now: Date): TicketSla {
  const created = ticket.createdAt.getTime()
  const settled = SETTLED_STATUSES.includes(ticket.status)
  return {
    firstResponse: targetStatus({
      target: 'firstResponse',
      startedAt: created,
      minutes: policy.firstResponseMinutes,
      completedAt: ticket.firstResponseAt,
      settled,
      now,
    }),
    resolution: targetStatus({
      target: 'resolution',
      startedAt: created,
      minutes: policy.resolutionMinutes,
      completedAt: ticket.resolvedAt,
      settled,
      now,
    }),
  }
}

interface TargetInput {
  readonly target: SlaTarget
  readonly startedAt: number
  readonly minutes: number
  readonly completedAt: Date | null
  readonly settled: boolean
  readonly now: Date
}

function targetStatus(input: TargetInput): SlaTargetStatus {
  const dueMs = input.startedAt + input.minutes * 60_000
  const dueAt = new Date(dueMs)
  const completedAt = input.completedAt
  const base = { target: input.target, dueAt, completedAt }

  if (completedAt) {
    return { ...base, state: completedAt.getTime() <= dueMs ? 'met' : 'breached' }
  }
  if (input.settled) return { ...base, state: 'paused' }

  const nowMs = input.now.getTime()
  if (nowMs >= dueMs) return { ...base, state: 'breached' }
  const remainingMs = dueMs - nowMs
  const atRiskMs = input.minutes * 60_000 * SLA_AT_RISK_SHARE
  return { ...base, state: remainingMs < atRiskMs ? 'at_risk' : 'on_track' }
}
