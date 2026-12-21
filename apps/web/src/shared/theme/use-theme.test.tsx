import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY } from './theme'
import { useTheme } from './use-theme'

/** A controllable stand-in for window.matchMedia. */
function mockSystemTheme(initialDark: boolean) {
  let dark = initialDark
  const listeners = new Set<() => void>()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('dark') ? dark : false
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
  return {
    setDark(next: boolean) {
      dark = next
      for (const listener of listeners) listener()
    },
  }
}

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-theme')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('applies the chosen theme to <html data-theme> and persists it', () => {
    mockSystemTheme(false)
    const { result } = renderHook(() => useTheme())

    act(() => result.current.setPreference('dark'))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(result.current.resolvedTheme).toBe('dark')

    act(() => result.current.setPreference('light'))
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('follows the OS theme while the preference is "system"', () => {
    const system = mockSystemTheme(false)
    const { result } = renderHook(() => useTheme())

    act(() => result.current.setPreference('system'))
    expect(document.documentElement.dataset.theme).toBe('light')

    act(() => system.setDark(true))
    expect(result.current.resolvedTheme).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
