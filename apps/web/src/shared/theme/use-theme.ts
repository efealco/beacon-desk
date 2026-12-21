import { useCallback, useEffect, useSyncExternalStore } from 'react'
import {
  applyTheme,
  DARK_SCHEME_QUERY,
  readStoredPreference,
  resolveTheme,
  writeStoredPreference,
  type ResolvedTheme,
  type ThemePreference,
} from './theme'

const preferenceListeners = new Set<() => void>()
let preference: ThemePreference = readStoredPreference(
  typeof localStorage === 'undefined' ? undefined : localStorage,
)

function subscribePreference(listener: () => void): () => void {
  preferenceListeners.add(listener)
  return () => {
    preferenceListeners.delete(listener)
  }
}

const getPreference = (): ThemePreference => preference

function subscribeSystem(listener: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia(DARK_SCHEME_QUERY)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

const getSystemPrefersDark = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia(DARK_SCHEME_QUERY).matches

export interface ThemeState {
  readonly preference: ThemePreference
  readonly resolvedTheme: ResolvedTheme
  readonly setPreference: (next: ThemePreference) => void
}

/**
 * Reads and changes the theme. Every caller shares one preference, so the shell menu and
 * the sign-in switcher stay in step. The resolved theme is written to `<html data-theme>`.
 */
export function useTheme(): ThemeState {
  const current = useSyncExternalStore(subscribePreference, getPreference)
  const systemPrefersDark = useSyncExternalStore(subscribeSystem, getSystemPrefersDark, () => false)
  const resolvedTheme = resolveTheme(current, systemPrefersDark)

  // The inline script in index.html already set this before the first paint; this keeps it
  // in step after the user changes the preference or the OS theme changes.
  useEffect(() => applyTheme(resolvedTheme), [resolvedTheme])

  const setPreference = useCallback((next: ThemePreference) => {
    preference = next
    writeStoredPreference(typeof localStorage === 'undefined' ? undefined : localStorage, next)
    for (const listener of preferenceListeners) listener()
  }, [])

  return { preference: current, resolvedTheme, setPreference }
}
