import { describe, expect, it } from 'vitest'
import { asAuditEventId, asOrganizationId, asUserId } from '../shared/ids'
import { AppError } from '../shared/errors'
import { AUDIT_SUMMARY_MAX_LENGTH, createAuditEvent, type NewAuditEvent } from './audit-event'

const base: NewAuditEvent = {
  organizationId: asOrganizationId('org-1'),
  actorId: asUserId('user-1'),
  action: 'ticket.updated',
  subjectType: 'ticket',
  subjectId: 'ticket-1',
  summary: 'Updated ticket: status',
  metadata: { changes: ['status'] },
  occurredAt: new Date('2026-01-01T00:00:00Z'),
}

describe('createAuditEvent', () => {
  it('returns the row with its id and a trimmed summary', () => {
    const event = createAuditEvent(asAuditEventId('audit-1'), { ...base, summary: '  Hello  ' })
    expect(event).toMatchObject({ id: 'audit-1', summary: 'Hello', actorId: 'user-1' })
  })

  it('accepts system events without an actor', () => {
    expect(createAuditEvent(asAuditEventId('a'), { ...base, actorId: null }).actorId).toBeNull()
  })

  it('rejects empty and overlong summaries', () => {
    const id = asAuditEventId('a')
    expect(() => createAuditEvent(id, { ...base, summary: '   ' })).toThrow(AppError)
    const long = 'x'.repeat(AUDIT_SUMMARY_MAX_LENGTH + 1)
    expect(() => createAuditEvent(id, { ...base, summary: long })).toThrow(
      /audit\.summary_invalid|1 to 200/,
    )
  })

  it('refuses metadata keys that could carry secrets or message bodies', () => {
    const id = asAuditEventId('a')
    for (const key of ['password', 'apiKey', 'api_key', 'accessToken', 'secret', 'messageBody']) {
      expect(() => createAuditEvent(id, { ...base, metadata: { [key]: 'x' } })).toThrow(AppError)
    }
  })
})
