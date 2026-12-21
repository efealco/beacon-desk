import { describe, expect, it } from 'vitest'
import { hueFromName, initialsOf } from './Avatar'

describe('Avatar helpers', () => {
  it('derives up to two initials from a name', () => {
    expect(initialsOf('Sam Rivera')).toBe('SR')
    expect(initialsOf('  ada   park  lovelace ')).toBe('AL')
    expect(initialsOf('Riley')).toBe('R')
    expect(initialsOf('')).toBe('?')
  })

  it('gives the same name the same hue, always within the color wheel', () => {
    expect(hueFromName('Sam Rivera')).toBe(hueFromName('Sam Rivera'))
    const hue = hueFromName('Riley Chen')
    expect(hue).toBeGreaterThanOrEqual(0)
    expect(hue).toBeLessThan(360)
  })
})
