/**
 * Decides who answers `/api`: the in-browser runtime (service worker) or a real server.
 * Components never care; they just call the API client.
 */
export type ApiMode = 'browser' | 'server'

export const apiMode: ApiMode = import.meta.env.VITE_API_MODE === 'server' ? 'server' : 'browser'

export const BASE_PATH = import.meta.env.BASE_URL
export const API_BASE_URL = `${BASE_PATH}api`

const RELOAD_FLAG = 'beacon:sw-reload'

/** Resolves once API requests from this page will be answered. */
export async function startBackend(): Promise<void> {
  if (apiMode === 'server') return
  if (!('serviceWorker' in navigator)) {
    throw new Error('This demo needs a browser with service worker support.')
  }

  await navigator.serviceWorker.register(`${BASE_PATH}sw.js`, { scope: BASE_PATH })
  await navigator.serviceWorker.ready
  if (navigator.serviceWorker.controller) {
    sessionStorage.removeItem(RELOAD_FLAG)
    return
  }

  // First visit: wait for the worker to claim this page. A hard reload bypasses service
  // workers entirely, so if claiming does not happen, reload once.
  const claimed = await Promise.race([
    new Promise<boolean>((resolve) =>
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), {
        once: true,
      }),
    ),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3_000)),
  ])
  if (!claimed && !sessionStorage.getItem(RELOAD_FLAG)) {
    sessionStorage.setItem(RELOAD_FLAG, '1')
    location.reload()
    await new Promise(() => {}) // never resolves; the page is reloading
  }
}

/** Deletes the in-browser database; the worker re-seeds it and reloads open tabs. */
export async function resetDemoData(): Promise<void> {
  const registration = await navigator.serviceWorker.ready
  registration.active?.postMessage({ type: 'reset-demo-data' })
}
