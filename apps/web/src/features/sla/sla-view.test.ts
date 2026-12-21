import { describe, expect, it } from 'vitest'
import {
  describeDue,
  describeTarget,
  formatMinutes,
  mostUrgentTarget,
  type TicketSlaDto,
} from './sla-view'

const NOW = new Date('2026-03-02T10:00:00.000Z')
const target = (
  state: TicketSlaDto['firstResponse']['state'],
  dueAt: string,
  completedAt: string | null = null,
) => ({
  state,
  dueAt,
  completedAt,
})

describe('formatMinutes', () => {
  it.each([
    [45, '45m'],
    [60, '1h'],
    [125, '2h 5m'],
    [48 * 60, '2d 0h'],
    [50 * 60, '2d 2h'],
  ])('formats %i minutes as %s', (minutes, text) => {
    expect(formatMinutes(minutes)).toBe(text)
  })
})

describe('describeDue', () => {
  it('describes time left and time overdue', () => {
    expect(describeDue('2026-03-02T11:05:00.000Z', NOW)).toBe('due in 1h 5m')
    expect(describeDue('2026-03-02T09:40:00.000Z', NOW)).toBe('overdue by 20m')
  })
})

describe('mostUrgentTarget', () => {
  it('prefers the more severe state', () => {
    const sla: TicketSlaDto = {
      firstResponse: target('on_track', '2026-03-02T12:00:00.000Z'),
      resolution: target('breached', '2026-03-02T09:00:00.000Z'),
    }
    expect(mostUrgentTarget(sla).name).toBe('resolution')
  })

  it('breaks ties by the earlier due instant', () => {
    const sla: TicketSlaDto = {
      firstResponse: target('at_risk', '2026-03-02T12:00:00.000Z'),
      resolution: target('at_risk', '2026-03-02T11:00:00.000Z'),
    }
    expect(mostUrgentTarget(sla).name).toBe('resolution')
  })

  it('ignores met targets when a running target exists', () => {
    const sla: TicketSlaDto = {
      firstResponse: target('met', '2026-03-02T09:00:00.000Z', '2026-03-02T08:30:00.000Z'),
      resolution: target('on_track', '2026-03-03T09:00:00.000Z'),
    }
    expect(mostUrgentTarget(sla).name).toBe('resolution')
  })
})

describe('describeTarget', () => {
  it('reads running, completed and paused targets in plain language', () => {
    expect(
      describeTarget('firstResponse', target('at_risk', '2026-03-02T10:20:00.000Z'), NOW),
    ).toBe('First response: at risk, due in 20m')
    expect(
      describeTarget(
        'resolution',
        target('met', '2026-03-03T10:00:00.000Z', '2026-03-02T09:00:00.000Z'),
        NOW,
      ),
    ).toBe('Resolution: met')
    expect(describeTarget('resolution', target('paused', '2026-03-03T10:00:00.000Z'), NOW)).toBe(
      'Resolution: paused',
    )
  })
})
