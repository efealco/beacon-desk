/**
 * Theme preference and its resolution. Pure functions plus two DOM touch points, so the
 * preference logic can be unit-tested without a browser.
 */
export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

/** localStorage key. Mirrored by the inline script in index.html; keep them in sync. */
export const THEME_STORAGE_KEY = 'beacon:theme'
export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)'

export const THEME_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system']

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system'
}

/** Turns a preference and the OS setting into the theme that is actually shown. */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light'
  return preference
}

export function readStoredPreference(
  storage: Pick<Storage, 'getItem'> | undefined,
): ThemePreference {
  try {
    const stored = storage?.getItem(THEME_STORAGE_KEY)
    return isThemePreference(stored) ? stored : 'system'
  } catch {
    // Storage can be blocked (private mode, sandboxed iframes). Fall back to the OS.
    return 'system'
  }
}

export function writeStoredPreference(
  storage: Pick<Storage, 'setItem' | 'removeItem'> | undefined,
  preference: ThemePreference,
): void {
  try {
    if (preference === 'system') storage?.removeItem(THEME_STORAGE_KEY)
    else storage?.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // The choice still applies for this page view; it just will not persist.
  }
}

/** Writes the resolved theme to `<html data-theme>`, which drives the CSS `color-scheme`. */
export function applyTheme(
  theme: ResolvedTheme,
  root: HTMLElement = document.documentElement,
): void {
  root.setAttribute('data-theme', theme)
}
