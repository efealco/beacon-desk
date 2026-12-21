// Public surface of @beacon/runtime-browser: hosts the full backend inside the browser.
export {
  createBrowserBackend,
  type BrowserBackend,
  type BrowserBackendOptions,
  type PgliteAssetUrls,
} from './browser-backend'
export { installServiceWorkerBackend, type ServiceWorkerCommand } from './service-worker'
