import { describe, expect, it } from 'vitest'
import { actionLabel, relativeAge, subjectHref } from './labels'

describe('audit labels', () => {
  it('names known actions and falls back to the raw action', () => {
    expect(actionLabel('ticket.updated')).toBe('Ticket changed')
    expect(actionLabel('future.thing')).toBe('future.thing')
  })

  it('links tickets, articles and members, and nothing else', () => {
    expect(subjectHref({ subjectType: 'ticket', subjectId: 't1' })).toBe('/tickets/t1')
    expect(subjectHref({ subjectType: 'article', subjectId: 'a1' })).toBe('/knowledge/a1')
    expect(subjectHref({ subjectType: 'member', subjectId: 'u1' })).toBe('/members')
    expect(subjectHref({ subjectType: 'session', subjectId: 's1' })).toBeNull()
    expect(subjectHref({ subjectType: 'ticket', subjectId: null })).toBeNull()
  })

  it('formats ages in minutes, hours and days', () => {
    const now = new Date('2026-01-10T12:00:00Z')
    expect(relativeAge('2026-01-10T11:55:00Z', now)).toBe('5 minutes ago')
    expect(relativeAge('2026-01-10T10:00:00Z', now)).toBe('2 hours ago')
    expect(relativeAge('2026-01-07T12:00:00Z', now)).toBe('3 days ago')
  })
})
