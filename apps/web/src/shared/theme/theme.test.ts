import { describe, expect, it } from 'vitest'
import {
  isThemePreference,
  readStoredPreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  writeStoredPreference,
} from './theme'

describe('resolveTheme', () => {
  it('uses an explicit preference regardless of the OS setting', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('follows the OS setting for "system"', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })
})

describe('stored preference', () => {
  it('reads a valid stored value and defaults to system otherwise', () => {
    const storage = new Map([[THEME_STORAGE_KEY, 'dark']])
    const fake = { getItem: (key: string) => storage.get(key) ?? null }
    expect(readStoredPreference(fake)).toBe('dark')
    expect(readStoredPreference({ getItem: () => 'purple' })).toBe('system')
    expect(readStoredPreference(undefined)).toBe('system')
  })

  it('survives storage that throws', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readStoredPreference(blocked)).toBe('system')
  })

  it('removes the key for "system" so the default stays implicit', () => {
    const calls: string[] = []
    const fake = {
      setItem: (key: string, value: string) => calls.push(`set ${key}=${value}`),
      removeItem: (key: string) => calls.push(`remove ${key}`),
    }
    writeStoredPreference(fake, 'system')
    writeStoredPreference(fake, 'light')
    expect(calls).toEqual([`remove ${THEME_STORAGE_KEY}`, `set ${THEME_STORAGE_KEY}=light`])
  })
})

describe('isThemePreference', () => {
  it('accepts only the three known values', () => {
    expect(['light', 'dark', 'system'].every(isThemePreference)).toBe(true)
    expect(isThemePreference('Dark')).toBe(false)
    expect(isThemePreference(null)).toBe(false)
  })
})
