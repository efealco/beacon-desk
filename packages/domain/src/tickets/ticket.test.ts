import { describe, expect, it } from 'vitest'
import { asOrganizationId, asTicketId, asUserId } from '../shared/ids'
import { AppError } from '../shared/errors'
import { openTicket } from './ticket'
import { changeStatus } from './ticket-lifecycle'
import { canReadTicket } from './ticket-policy'

const now = new Date('2026-01-01T10:00:00Z')
const org = asOrganizationId('org-1')
const requester = asUserId('user-requester')

const ticket = openTicket(
  {
    id: asTicketId('t-1'),
    organizationId: org,
    requesterId: requester,
    subject: '  Cannot log in  ',
    description: 'The sign-in page spins forever.',
  },
  now,
)

describe('openTicket', () => {
  it('creates a new, unassigned ticket with trimmed text and default priority', () => {
    expect(ticket).toMatchObject({
      subject: 'Cannot log in',
      status: 'new',
      priority: 'normal',
      assigneeId: null,
      createdAt: now,
    })
  })

  it('rejects a subject that is too short', () => {
    expect(() =>
      openTicket(
        {
          id: asTicketId('t'),
          organizationId: org,
          requesterId: requester,
          subject: 'x',
          description: 'd',
        },
        now,
      ),
    ).toThrowError(expect.objectContaining({ kind: 'validation', code: 'ticket.invalid_subject' }))
  })
})

describe('changeStatus', () => {
  const later = new Date('2026-01-01T11:00:00Z')

  it('moves along an allowed transition and bumps updatedAt', () => {
    expect(changeStatus(ticket, 'open', later)).toMatchObject({ status: 'open', updatedAt: later })
  })

  it('refuses to leave a closed ticket', () => {
    const closed = changeStatus(ticket, 'closed', later)
    expect(() => changeStatus(closed, 'open', later)).toThrow(AppError)
  })
})

describe('canReadTicket', () => {
  it('lets staff read any ticket in their organization', () => {
    expect(
      canReadTicket({ userId: asUserId('agent'), organizationId: org, role: 'agent' }, ticket),
    ).toBe(true)
  })

  it('lets a requester read only their own tickets', () => {
    expect(
      canReadTicket({ userId: requester, organizationId: org, role: 'requester' }, ticket),
    ).toBe(true)
    expect(
      canReadTicket({ userId: asUserId('other'), organizationId: org, role: 'requester' }, ticket),
    ).toBe(false)
  })

  it('never crosses organizations', () => {
    expect(
      canReadTicket(
        { userId: asUserId('agent'), organizationId: asOrganizationId('org-2'), role: 'owner' },
        ticket,
      ),
    ).toBe(false)
  })
})
