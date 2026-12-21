import { describe, expect, it } from 'vitest'
import { queryKeysFor, registerInvalidation } from './invalidation-registry'

describe('invalidation registry', () => {
  it('matches exact types and prefix wildcards', () => {
    const unregister = registerInvalidation('demo.*', () => ['demo'])
    const exact = registerInvalidation('demo.exact', () => ['exact'])

    expect(queryKeysFor('demo.created')).toEqual([['demo']])
    expect(queryKeysFor('demo.exact')).toEqual([['demo'], ['exact']])
    expect(queryKeysFor('other.created')).toEqual([])
    expect(queryKeysFor('demonstration.created')).toEqual([])

    unregister()
    exact()
    expect(queryKeysFor('demo.exact')).toEqual([])
  })

  it('maps ticket events to the ticket cache once the tickets feature is loaded', async () => {
    await import('../../features/tickets/live')
    expect(queryKeysFor('ticket.created')).toEqual([['tickets']])
  })
})
