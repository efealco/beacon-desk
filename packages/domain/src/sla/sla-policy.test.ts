import { describe, expect, it } from 'vitest'
import { AppError } from '../shared/errors'
import { asOrganizationId } from '../shared/ids'
import { assertSlaTargets, DEFAULT_SLA_TARGETS, defaultSlaPolicies } from './sla-policy'

const ORG = asOrganizationId('00000000-0000-4000-8000-0000000000a1')

describe('default SLA policies', () => {
  it('seed one policy per priority with the documented defaults', () => {
    const policies = defaultSlaPolicies(ORG, new Date('2026-01-01T00:00:00Z'))
    expect(policies.map((p) => p.priority)).toEqual(['low', 'normal', 'high', 'urgent'])
    expect(DEFAULT_SLA_TARGETS.urgent).toEqual({ firstResponseMinutes: 30, resolutionMinutes: 240 })
    expect(DEFAULT_SLA_TARGETS.high).toEqual({ firstResponseMinutes: 120, resolutionMinutes: 1440 })
    expect(DEFAULT_SLA_TARGETS.normal).toEqual({
      firstResponseMinutes: 480,
      resolutionMinutes: 4320,
    })
    expect(DEFAULT_SLA_TARGETS.low).toEqual({
      firstResponseMinutes: 1440,
      resolutionMinutes: 10080,
    })
  })
})

describe('assertSlaTargets', () => {
  it('accepts whole minutes with first response not longer than resolution', () => {
    expect(assertSlaTargets({ firstResponseMinutes: 60, resolutionMinutes: 60 })).toEqual({
      firstResponseMinutes: 60,
      resolutionMinutes: 60,
    })
  })

  it.each([
    ['zero minutes', { firstResponseMinutes: 0, resolutionMinutes: 60 }],
    ['fractional minutes', { firstResponseMinutes: 1.5, resolutionMinutes: 60 }],
    ['more than a year', { firstResponseMinutes: 1, resolutionMinutes: 525_601 }],
    ['first response after resolution', { firstResponseMinutes: 120, resolutionMinutes: 60 }],
  ])('rejects %s with sla.invalid_target', (_label, targets) => {
    try {
      assertSlaTargets(targets)
      expect.unreachable('expected a validation error')
    } catch (error) {
      expect(error).toBeInstanceOf(AppError)
      expect((error as AppError).code).toBe('sla.invalid_target')
      expect((error as AppError).kind).toBe('validation')
    }
  })
})
