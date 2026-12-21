import { describe, expect, it } from 'vitest'
import { acceptanceRate, compliance } from './analytics-metrics'

describe('compliance', () => {
  it('is the share of measured tickets that met the target', () => {
    expect(compliance({ met: 3, breached: 1 })).toEqual({
      met: 3,
      breached: 1,
      measured: 4,
      rate: 0.75,
    })
  })

  it('has no rate when nothing is measured yet', () => {
    expect(compliance({ met: 0, breached: 0 })).toMatchObject({ measured: 0, rate: null })
  })

  it('reaches 0 and 1 at the extremes', () => {
    expect(compliance({ met: 0, breached: 5 }).rate).toBe(0)
    expect(compliance({ met: 5, breached: 0 }).rate).toBe(1)
  })
})

describe('acceptanceRate', () => {
  it('divides accepted by decided suggestions, ignoring pending and failed ones', () => {
    expect(acceptanceRate({ accepted: 2, rejected: 2 })).toBe(0.5)
  })

  it('has no rate before any suggestion is decided', () => {
    expect(acceptanceRate({ accepted: 0, rejected: 0 })).toBeNull()
  })
})
