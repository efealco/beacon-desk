/// <reference lib="webworker" />
// Service worker entry: hosts the whole backend (API + use cases + Postgres) in the browser.
import { installServiceWorkerBackend } from '@beacon/runtime-browser'

declare const self: ServiceWorkerGlobalScope

const asset = (name: string) => new URL(`pglite/${name}`, self.registration.scope)

installServiceWorkerBackend(self, {
  indexedDbName: 'beacon-desk',
  assets: {
    wasm: asset('pglite.wasm'),
    initdbWasm: asset('initdb.wasm'),
    fsBundle: asset('pglite.data'),
  },
})
