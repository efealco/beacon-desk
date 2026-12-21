import { createBrowserBackend, type BrowserBackendOptions } from './browser-backend'

/**
 * Messages the page can send to the service worker. The key travels once, in memory, and is
 * never written to storage or logged; the page should resend it after the worker restarts.
 */
export type ServiceWorkerCommand =
  | { readonly type: 'reset-demo-data' }
  | { readonly type: 'set-anthropic-key'; readonly key: string }
  | { readonly type: 'clear-anthropic-key' }

/**
 * Turns a service worker into the API server for its scope. The page keeps calling
 * `fetch('/…/api/…')` and never knows whether a real server or this worker answered.
 */
export function installServiceWorkerBackend(
  scope: ServiceWorkerGlobalScope,
  options: Omit<BrowserBackendOptions, 'basePath'> & { basePath?: string },
): void {
  const basePath = options.basePath ?? new URL(scope.registration.scope).pathname
  const backend = createBrowserBackend({ ...options, basePath })

  scope.addEventListener('install', () => void scope.skipWaiting())
  scope.addEventListener('activate', (event) => event.waitUntil(scope.clients.claim()))

  scope.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url)
    if (url.origin !== scope.location.origin || !backend.handles(url)) return
    event.respondWith(backend.fetch(event.request))
  })

  scope.addEventListener('message', (event) => {
    const command = event.data as ServiceWorkerCommand | undefined
    if (command?.type === 'reset-demo-data') event.waitUntil(resetAndReload(scope, backend))
    if (command?.type === 'set-anthropic-key' && typeof command.key === 'string') {
      backend.setAnthropicKey(command.key)
    }
    if (command?.type === 'clear-anthropic-key') backend.clearAnthropicKey()
  })
}

async function resetAndReload(
  scope: ServiceWorkerGlobalScope,
  backend: ReturnType<typeof createBrowserBackend>,
): Promise<void> {
  await backend.reset()
  for (const client of await scope.clients.matchAll({ type: 'window' })) {
    void (client as WindowClient).navigate(client.url)
  }
}
