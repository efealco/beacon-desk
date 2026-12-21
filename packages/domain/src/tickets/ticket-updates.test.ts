import { describe, expect, it } from 'vitest'
import { asOrganizationId, asTicketId, asUserId } from '../shared/ids'
import { openTicket } from './ticket'
import { assignTicket, changePriority } from './ticket-updates'

const now = new Date('2026-01-01T10:00:00Z')
const later = new Date('2026-01-01T11:00:00Z')
const agent = asUserId('agent')

const ticket = openTicket(
  {
    id: asTicketId('t-1'),
    organizationId: asOrganizationId('org-1'),
    requesterId: asUserId('requester'),
    subject: 'Cannot log in',
    description: 'The sign-in page spins forever.',
  },
  now,
)

describe('assignTicket', () => {
  it('assigns and unassigns, bumping updatedAt', () => {
    const assigned = assignTicket(ticket, agent, later)
    expect(assigned).toMatchObject({ assigneeId: agent, updatedAt: later })
    expect(assignTicket(assigned, null, later).assigneeId).toBeNull()
  })

  it('returns the same ticket when the assignee does not change', () => {
    expect(assignTicket(ticket, null, later)).toBe(ticket)
  })
})

describe('changePriority', () => {
  it('sets the priority and bumps updatedAt', () => {
    expect(changePriority(ticket, 'urgent', later)).toMatchObject({
      priority: 'urgent',
      updatedAt: later,
    })
  })

  it('returns the same ticket when the priority does not change', () => {
    expect(changePriority(ticket, 'normal', later)).toBe(ticket)
  })
})
