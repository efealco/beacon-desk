import { describe, expect, it } from 'vitest'
import { normalizeOrganizationName, slugify } from './organization-name'

describe('slugify', () => {
  it('lowercases, folds accents and joins words with dashes', () => {
    expect(slugify('Lumen Labs')).toBe('lumen-labs')
    expect(slugify('  Café   Crème & Co. ')).toBe('cafe-creme-co')
  })

  it('falls back to a generic handle when nothing usable remains', () => {
    expect(slugify('!!! ???')).toBe('workspace')
    expect(slugify('日本語')).toBe('workspace')
  })

  it('caps the length without leaving a trailing dash', () => {
    const slug = slugify(`${'a'.repeat(59)} bbbb`)
    expect(slug.length).toBeLessThanOrEqual(60)
    expect(slug.endsWith('-')).toBe(false)
  })
})

describe('normalizeOrganizationName', () => {
  it('trims the name', () => {
    expect(normalizeOrganizationName('  Acme  ')).toBe('Acme')
  })

  it('rejects names shorter than 2 or longer than 80 characters', () => {
    expect(() => normalizeOrganizationName('A')).toThrowError(
      expect.objectContaining({ kind: 'validation', code: 'organization.invalid_name' }),
    )
    expect(() => normalizeOrganizationName('x'.repeat(81))).toThrowError(
      expect.objectContaining({ kind: 'validation', code: 'organization.invalid_name' }),
    )
    expect(normalizeOrganizationName('x'.repeat(80))).toHaveLength(80)
  })
})
