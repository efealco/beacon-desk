/**
 * Holds the bearer token. sessionStorage (not localStorage) limits it to one tab and the
 * tab's lifetime. See docs/adr/0003-bearer-token-sessions.md for the trade-off.
 */
const KEY = 'beacon:session-token'

type Listener = () => void
const listeners = new Set<Listener>()

export const sessionStore = {
  getToken: (): string | null => sessionStorage.getItem(KEY),
  setToken(token: string | null): void {
    if (token) sessionStorage.setItem(KEY, token)
    else sessionStorage.removeItem(KEY)
    for (const listener of listeners) listener()
  },
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
