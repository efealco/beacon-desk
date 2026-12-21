import { describe, expect, it } from 'vitest'
import { asOrganizationId, asTicketId, asUserId } from '../shared/ids'
import { openTicket, type Ticket } from './ticket'
import { changeStatus, recordRequesterReply, recordStaffReply } from './ticket-lifecycle'

const opened = new Date('2026-01-01T10:00:00Z')
const later = new Date('2026-01-01T11:00:00Z')
const latest = new Date('2026-01-01T12:00:00Z')

const fresh = (): Ticket =>
  openTicket(
    {
      id: asTicketId('t-1'),
      organizationId: asOrganizationId('org-1'),
      requesterId: asUserId('requester'),
      subject: 'Cannot log in',
      description: 'The sign-in page spins forever.',
    },
    opened,
  )

describe('resolvedAt', () => {
  it('is stamped when a ticket is resolved', () => {
    expect(changeStatus(fresh(), 'resolved', later).resolvedAt).toEqual(later)
  })

  it('is cleared when a resolved ticket is reopened', () => {
    const resolved = changeStatus(fresh(), 'resolved', later)
    expect(changeStatus(resolved, 'open', latest).resolvedAt).toBeNull()
  })

  it('is kept when a resolved ticket is closed', () => {
    const resolved = changeStatus(fresh(), 'resolved', later)
    expect(changeStatus(resolved, 'closed', latest).resolvedAt).toEqual(later)
  })
})

describe('recordStaffReply', () => {
  it('moves a new ticket to open and sets firstResponseAt', () => {
    expect(recordStaffReply(fresh(), later)).toMatchObject({
      status: 'open',
      firstResponseAt: later,
      updatedAt: later,
    })
  })

  it('keeps the first response time on later replies', () => {
    const first = recordStaffReply(fresh(), later)
    expect(recordStaffReply(first, latest).firstResponseAt).toEqual(later)
  })

  it('does not change the status of a pending ticket', () => {
    const pending = changeStatus(recordStaffReply(fresh(), later), 'pending', latest)
    expect(recordStaffReply(pending, latest).status).toBe('pending')
  })

  it('refuses a closed ticket', () => {
    const closed = changeStatus(fresh(), 'closed', later)
    expect(() => recordStaffReply(closed, latest)).toThrowError(
      expect.objectContaining({ kind: 'validation', code: 'ticket.closed' }),
    )
  })
})

describe('recordRequesterReply', () => {
  it('reopens a resolved ticket', () => {
    const resolved = changeStatus(fresh(), 'resolved', later)
    expect(recordRequesterReply(resolved, latest)).toMatchObject({
      status: 'open',
      resolvedAt: null,
      updatedAt: latest,
    })
  })

  it('keeps the status of an open ticket and does not set firstResponseAt', () => {
    const reply = recordRequesterReply(fresh(), later)
    expect(reply).toMatchObject({ status: 'new', firstResponseAt: null })
  })

  it('refuses a closed ticket', () => {
    const closed = changeStatus(fresh(), 'closed', later)
    expect(() => recordRequesterReply(closed, latest)).toThrowError(
      expect.objectContaining({ kind: 'validation', code: 'ticket.closed' }),
    )
  })
})
