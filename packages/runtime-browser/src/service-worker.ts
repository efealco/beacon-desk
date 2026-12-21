import { createBrowserBackend, type BrowserBackendOptions } from './browser-backend'

/** Messages the page can send to the service worker. */
export type ServiceWorkerCommand = { readonly type: 'reset-demo-data' }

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
