import { describe, expect, it } from 'vitest'
import {
  appliesClientOnlyOpenFilter,
  isOpenStatus,
  parseInboxSearch,
  serializeInboxSearch,
  toTicketListFilters,
} from './inbox-search'

describe('parseInboxSearch', () => {
  it('defaults to the All open view when the URL has no params', () => {
    expect(parseInboxSearch({})).toEqual({})
    expect(toTicketListFilters(parseInboxSearch({}))).toEqual({})
    expect(appliesClientOnlyOpenFilter(parseInboxSearch({}))).toBe(true)
  })

  it('drops unknown or invalid values instead of throwing', () => {
    expect(
      parseInboxSearch({ view: 'everything', status: 'bogus', priority: 7, assignee: 'someone' }),
    ).toEqual({})
  })

  it('keeps valid values and trims and caps the query', () => {
    expect(parseInboxSearch({ view: 'urgent', q: '  refund  ' })).toEqual({
      view: 'urgent',
      q: '  refund  ',
    })
    expect(parseInboxSearch({ q: 'x'.repeat(500) }).q).toHaveLength(200)
    expect(parseInboxSearch({ q: '   ' })).toEqual({})
  })
})

describe('serializeInboxSearch', () => {
  it('omits the default view so URLs stay short', () => {
    expect(serializeInboxSearch({ view: 'open' })).toEqual({})
    expect(serializeInboxSearch({ view: 'mine', priority: 'high' })).toEqual({
      view: 'mine',
      priority: 'high',
    })
  })

  it('round-trips through parse', () => {
    const search = { view: 'unassigned', status: 'pending', q: 'vpn' } as const
    expect(parseInboxSearch(serializeInboxSearch(search))).toEqual(search)
  })
})

describe('toTicketListFilters', () => {
  it('maps saved views to API filters', () => {
    expect(toTicketListFilters({ view: 'mine' })).toEqual({ assignee: 'me' })
    expect(toTicketListFilters({ view: 'unassigned' })).toEqual({ assignee: 'unassigned' })
    expect(toTicketListFilters({ view: 'urgent' })).toEqual({ priority: 'urgent' })
    expect(toTicketListFilters({ view: 'resolved' })).toEqual({ status: 'resolved' })
  })

  it('lets explicit filters override a view default', () => {
    expect(toTicketListFilters({ view: 'resolved', status: 'closed' })).toEqual({
      status: 'closed',
    })
    expect(toTicketListFilters({ view: 'mine', q: 'printer' })).toEqual({
      assignee: 'me',
      q: 'printer',
    })
  })

  it('treats new, open and pending as open', () => {
    expect(isOpenStatus('new')).toBe(true)
    expect(isOpenStatus('pending')).toBe(true)
    expect(isOpenStatus('resolved')).toBe(false)
    expect(isOpenStatus('closed')).toBe(false)
  })
})
