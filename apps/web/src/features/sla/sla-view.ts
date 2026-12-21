import type { Tone } from '../../shared/ui'

/** One SLA target as the API sends it. Dates are ISO strings. */
export interface SlaTargetDto {
  readonly state: SlaState
  readonly dueAt: string
  readonly completedAt: string | null
}

export interface TicketSlaDto {
  readonly firstResponse: SlaTargetDto
  readonly resolution: SlaTargetDto
}

export type SlaState = 'on_track' | 'at_risk' | 'breached' | 'met' | 'paused'
export type SlaTargetName = 'firstResponse' | 'resolution'

export const SLA_TARGET_LABEL: Record<SlaTargetName, string> = {
  firstResponse: 'First response',
  resolution: 'Resolution',
}

export const SLA_STATE_LABEL: Record<SlaState, string> = {
  on_track: 'On track',
  at_risk: 'At risk',
  breached: 'Breached',
  met: 'Met',
  paused: 'Paused',
}

export const SLA_STATE_TONE: Record<SlaState, Tone> = {
  on_track: 'info',
  at_risk: 'warning',
  breached: 'danger',
  met: 'success',
  paused: 'neutral',
}

/** Most urgent first. Used to pick the state a compact badge shows. */
const SEVERITY: readonly SlaState[] = ['breached', 'at_risk', 'on_track', 'met', 'paused']

const rank = (state: SlaState) => SEVERITY.indexOf(state)

/**
 * The target that needs attention most: the most severe state, and among equals the one due
 * first. Ties keep the first response before resolution.
 */
export function mostUrgentTarget(sla: TicketSlaDto): {
  readonly name: SlaTargetName
  readonly target: SlaTargetDto
} {
  const candidates = (['firstResponse', 'resolution'] as const).map((name) => ({
    name,
    target: sla[name],
  }))
  return candidates.reduce((best, candidate) => {
    const byState = rank(candidate.target.state) - rank(best.target.state)
    if (byState !== 0) return byState < 0 ? candidate : best
    return Date.parse(candidate.target.dueAt) < Date.parse(best.target.dueAt) ? candidate : best
  })
}

/** Human duration to the due instant, e.g. `due in 1h 5m` or `overdue by 20m`. */
export function describeDue(dueAt: string, now: Date): string {
  const deltaMs = Date.parse(dueAt) - now.getTime()
  const minutes = Math.round(Math.abs(deltaMs) / 60_000)
  const duration = formatMinutes(minutes)
  return deltaMs >= 0 ? `due in ${duration}` : `overdue by ${duration}`
}

/** `45m`, `3h`, `2h 5m`, `4d 3h`. Pure, so tests can pin it. */
export function formatMinutes(totalMinutes: number): string {
  if (totalMinutes < 60) return `${totalMinutes}m`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours >= 48) return `${Math.floor(hours / 24)}d ${hours % 24}h`
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

/** Short line for one target: its label, state and timing. */
export function describeTarget(name: SlaTargetName, target: SlaTargetDto, now: Date): string {
  const label = SLA_TARGET_LABEL[name]
  const state = SLA_STATE_LABEL[target.state]
  if (target.completedAt) return `${label}: ${state.toLowerCase()}`
  if (target.state === 'paused') return `${label}: paused`
  return `${label}: ${state.toLowerCase()}, ${describeDue(target.dueAt, now)}`
}
