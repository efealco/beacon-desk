import { describe, expect, it } from 'vitest'
import { resolveInboxKey } from './use-inbox-keyboard'

const base = { modifier: false, fromEditable: false, activeIndex: 0, count: 3 }

describe('resolveInboxKey', () => {
  it('moves down with j and up with k, clamped to the list', () => {
    expect(resolveInboxKey({ ...base, key: 'j' })).toEqual({ type: 'move', index: 1 })
    expect(resolveInboxKey({ ...base, key: 'j', activeIndex: 2 })).toEqual({
      type: 'move',
      index: 2,
    })
    expect(resolveInboxKey({ ...base, key: 'k' })).toEqual({ type: 'move', index: 0 })
  })

  it('opens the active row on Enter only when a row exists', () => {
    expect(resolveInboxKey({ ...base, key: 'Enter' })).toEqual({ type: 'open' })
    expect(resolveInboxKey({ ...base, key: 'Enter', count: 0 })).toBeNull()
  })

  it('focuses search with / and starts a new ticket with c', () => {
    expect(resolveInboxKey({ ...base, key: '/' })).toEqual({ type: 'focus-search' })
    expect(resolveInboxKey({ ...base, key: 'c' })).toEqual({ type: 'compose' })
  })

  it('ignores keys typed into fields and keys with modifiers', () => {
    expect(resolveInboxKey({ ...base, key: 'j', fromEditable: true })).toBeNull()
    expect(resolveInboxKey({ ...base, key: 'c', modifier: true })).toBeNull()
  })

  it('ignores unrelated keys', () => {
    expect(resolveInboxKey({ ...base, key: 'x' })).toBeNull()
  })
})
