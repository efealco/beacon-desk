/** Met and breached outcomes of one SLA target over a set of tickets. */
export interface OutcomeCounts {
  readonly met: number
  readonly breached: number
}

export interface Compliance extends OutcomeCounts {
  /** Met plus breached: the tickets whose outcome is already known. */
  readonly measured: number
  /** Share of measured tickets that met the target, from 0 to 1. Null when nothing is measured. */
  readonly rate: number | null
}

/**
 * SLA compliance. Only outcomes that are known count: running tickets that are not yet due
 * (on track, at risk) and paused targets are left out, so the rate cannot be inflated by
 * tickets that are still open.
 */
export function compliance(counts: OutcomeCounts): Compliance {
  const measured = counts.met + counts.breached
  return {
    met: counts.met,
    breached: counts.breached,
    measured,
    rate: measured === 0 ? null : counts.met / measured,
  }
}

/** Share of decided AI suggestions that were accepted. Pending and failed ones are not decided. */
export function acceptanceRate(decided: { accepted: number; rejected: number }): number | null {
  const total = decided.accepted + decided.rejected
  return total === 0 ? null : decided.accepted / total
}
