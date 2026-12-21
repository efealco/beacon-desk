import { describe, expect, it } from 'vitest'
import { asOrganizationId, asTicketId, asUserId } from '../shared/ids'
import { openTicket, type Ticket, type TicketStatus } from '../tickets/ticket'
import { DEFAULT_SLA_TARGETS, type SlaPolicy } from './sla-policy'
import { slaStatus } from './sla-status'

const ORG = asOrganizationId('00000000-0000-4000-8000-0000000000a1')
const CREATED = new Date('2026-03-02T09:00:00.000Z')
const MIN = 60_000

/** Normal priority: 480 min first response, 4320 min resolution. */
const policy: SlaPolicy = {
  ...DEFAULT_SLA_TARGETS.normal,
  organizationId: ORG,
  priority: 'normal',
  updatedAt: CREATED,
}

const ticketAt = (
  overrides: Partial<Pick<Ticket, 'status' | 'firstResponseAt' | 'resolvedAt'>> = {},
): Ticket => ({
  ...openTicket(
    {
      id: asTicketId('00000000-0000-4000-8000-0000000000b1'),
      organizationId: ORG,
      requesterId: asUserId('00000000-0000-4000-8000-0000000000c1'),
      subject: 'Cannot log in',
      description: 'The password reset email never arrives.',
    },
    CREATED,
  ),
  ...overrides,
})

const minutesAfterCreation = (minutes: number) => new Date(CREATED.getTime() + minutes * MIN)

describe('slaStatus: running targets', () => {
  it('is on track when more than 25% of the first response target is left', () => {
    const now = minutesAfterCreation(480 * 0.5) // 240 of 480 minutes used
    const sla = slaStatus(ticketAt(), policy, now)
    expect(sla.firstResponse.state).toBe('on_track')
    expect(sla.firstResponse.dueAt).toEqual(minutesAfterCreation(480))
    expect(sla.firstResponse.completedAt).toBeNull()
  })

  it('is at risk when less than 25% of the target is left', () => {
    const now = minutesAfterCreation(480 * 0.8) // 96 minutes left, 25% is 120
    expect(slaStatus(ticketAt(), policy, now).firstResponse.state).toBe('at_risk')
  })

  it('switches from on track to at risk exactly at the 75% mark', () => {
    const exactlyQuarterLeft = minutesAfterCreation(360) // 120 of 480 minutes left
    expect(slaStatus(ticketAt(), policy, exactlyQuarterLeft).firstResponse.state).toBe('on_track')
    const justPast = new Date(exactlyQuarterLeft.getTime() + 1)
    expect(slaStatus(ticketAt(), policy, justPast).firstResponse.state).toBe('at_risk')
  })

  it('is breached at the due instant and afterwards', () => {
    const due = minutesAfterCreation(480)
    expect(slaStatus(ticketAt(), policy, due).firstResponse.state).toBe('breached')
    const later = minutesAfterCreation(900)
    expect(slaStatus(ticketAt(), policy, later).firstResponse.state).toBe('breached')
  })

  it('tracks the resolution target independently of the first response', () => {
    const now = minutesAfterCreation(480 + 10) // first response overdue, resolution fine
    const sla = slaStatus(ticketAt(), policy, now)
    expect(sla.firstResponse.state).toBe('breached')
    expect(sla.resolution.state).toBe('on_track')
    expect(sla.resolution.dueAt).toEqual(minutesAfterCreation(4320))
  })
})

describe('slaStatus: completed targets', () => {
  it('is met when the first reply arrived before the due instant', () => {
    const replied = minutesAfterCreation(100)
    const sla = slaStatus(ticketAt({ firstResponseAt: replied }), policy, minutesAfterCreation(900))
    expect(sla.firstResponse.state).toBe('met')
    expect(sla.firstResponse.completedAt).toEqual(replied)
  })

  it('is met when the reply arrived exactly at the due instant', () => {
    const replied = minutesAfterCreation(480)
    const sla = slaStatus(ticketAt({ firstResponseAt: replied }), policy, replied)
    expect(sla.firstResponse.state).toBe('met')
  })

  it('is breached when the reply arrived after the due instant, even if checked later', () => {
    const replied = minutesAfterCreation(481)
    const sla = slaStatus(
      ticketAt({ firstResponseAt: replied }),
      policy,
      minutesAfterCreation(5000),
    )
    expect(sla.firstResponse.state).toBe('breached')
  })

  it('keeps a completed target settled long after its due instant', () => {
    const resolved = minutesAfterCreation(1000) // before the 4320 minute resolution due
    const sla = slaStatus(
      ticketAt({ status: 'resolved', resolvedAt: resolved }),
      policy,
      minutesAfterCreation(20_000),
    )
    expect(sla.resolution.state).toBe('met')
    expect(sla.firstResponse.state).toBe('paused') // no reply before resolving
  })
})

describe('slaStatus: resolution and reopening', () => {
  it('meets resolution when resolved before the due instant', () => {
    const resolved = minutesAfterCreation(4000)
    const sla = slaStatus(
      ticketAt({ status: 'resolved', resolvedAt: resolved }),
      policy,
      minutesAfterCreation(4100),
    )
    expect(sla.resolution.state).toBe('met')
  })

  it('breaches resolution when resolved after the due instant', () => {
    const resolved = minutesAfterCreation(5000)
    const sla = slaStatus(
      ticketAt({ status: 'resolved', resolvedAt: resolved }),
      policy,
      minutesAfterCreation(5100),
    )
    expect(sla.resolution.state).toBe('breached')
  })

  it('resumes measuring resolution when a resolved ticket is reopened', () => {
    // Reopened: resolvedAt is cleared, so the running target is measured again.
    const sla = slaStatus(ticketAt({ status: 'open' }), policy, minutesAfterCreation(4000))
    expect(sla.resolution.state).toBe('at_risk')
  })
})

describe('slaStatus: settled tickets', () => {
  const settledStatuses: TicketStatus[] = ['resolved', 'closed']

  it.each(settledStatuses)('pauses an unanswered first response on a %s ticket', (status) => {
    const sla = slaStatus(
      ticketAt({ status, resolvedAt: status === 'resolved' ? minutesAfterCreation(10) : null }),
      policy,
      minutesAfterCreation(100_000),
    )
    expect(sla.firstResponse.state).toBe('paused')
  })

  it('pauses an unresolved closed ticket instead of breaching it', () => {
    const sla = slaStatus(ticketAt({ status: 'closed' }), policy, minutesAfterCreation(100_000))
    expect(sla.resolution.state).toBe('paused')
    expect(sla.resolution.completedAt).toBeNull()
  })

  it('still reports a completed target on a closed ticket', () => {
    const replied = minutesAfterCreation(50)
    const sla = slaStatus(
      ticketAt({ status: 'closed', firstResponseAt: replied }),
      policy,
      minutesAfterCreation(100_000),
    )
    expect(sla.firstResponse.state).toBe('met')
  })
})
