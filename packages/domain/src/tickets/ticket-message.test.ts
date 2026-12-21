import { describe, expect, it } from 'vitest'
import { asOrganizationId, asTicketId, asTicketMessageId, asUserId } from '../shared/ids'
import { AppError } from '../shared/errors'
import { canReadMessage, assertCanPostMessage } from './ticket-message-policy'
import { writeMessage, type TicketMessage } from './ticket-message'
import type { Actor } from '../identity/actor'

const now = new Date('2026-01-01T10:00:00Z')
const org = asOrganizationId('org-1')

const message = (visibility: TicketMessage['visibility']): TicketMessage =>
  writeMessage(
    {
      id: asTicketMessageId('m-1'),
      organizationId: org,
      ticketId: asTicketId('t-1'),
      authorId: asUserId('agent'),
      visibility,
      body: '  Looking into it.  ',
    },
    now,
  )

const actorOf = (role: Actor['role'], organizationId = org): Actor => ({
  userId: asUserId(`${role}-user`),
  organizationId,
  role,
})

describe('writeMessage', () => {
  it('trims the body and stamps the creation time', () => {
    expect(message('public')).toMatchObject({ body: 'Looking into it.', createdAt: now })
  })

  it('rejects an empty body', () => {
    expect(() =>
      writeMessage(
        {
          id: asTicketMessageId('m'),
          organizationId: org,
          ticketId: asTicketId('t'),
          authorId: asUserId('a'),
          visibility: 'public',
          body: '   ',
        },
        now,
      ),
    ).toThrowError(expect.objectContaining({ kind: 'validation', code: 'ticket.invalid_message' }))
  })

  it('rejects a body longer than 10,000 characters', () => {
    expect(() =>
      writeMessage(
        {
          id: asTicketMessageId('m'),
          organizationId: org,
          ticketId: asTicketId('t'),
          authorId: asUserId('a'),
          visibility: 'public',
          body: 'x'.repeat(10_001),
        },
        now,
      ),
    ).toThrow(AppError)
  })
})

describe('canReadMessage', () => {
  it('lets everyone in the organization read public messages', () => {
    expect(canReadMessage(actorOf('requester'), message('public'))).toBe(true)
    expect(canReadMessage(actorOf('agent'), message('public'))).toBe(true)
  })

  it('hides internal notes from requesters', () => {
    expect(canReadMessage(actorOf('requester'), message('internal'))).toBe(false)
  })

  it('shows internal notes to staff', () => {
    expect(canReadMessage(actorOf('agent'), message('internal'))).toBe(true)
  })

  it('never crosses organizations', () => {
    expect(canReadMessage(actorOf('owner', asOrganizationId('org-2')), message('public'))).toBe(
      false,
    )
  })
})

describe('assertCanPostMessage', () => {
  it('lets requesters post public replies', () => {
    expect(() => assertCanPostMessage(actorOf('requester'), 'public')).not.toThrow()
  })

  it('forbids requesters from posting internal notes', () => {
    expect(() => assertCanPostMessage(actorOf('requester'), 'internal')).toThrowError(
      expect.objectContaining({ kind: 'forbidden', code: 'permission.ticket:internal-note' }),
    )
  })

  it('lets agents post internal notes', () => {
    expect(() => assertCanPostMessage(actorOf('agent'), 'internal')).not.toThrow()
  })
})
