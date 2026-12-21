import { IdbFs, type PGliteOptions } from '@electric-sql/pglite'
import {
  createApplication,
  InMemoryEventBus,
  InMemoryJobQueue,
  randomIdGenerator,
  registerSlaJobs,
  startAutoTriage,
  systemClock,
  WebCryptoPasswordHasher,
  webCryptoSessionTokens,
  NoOpRateLimiter,
  startAuditRecorder,
} from '@beacon/application'
import { createApi } from '@beacon/api'
import { DrizzleUnitOfWork, migrate, seedDemoData } from '@beacon/db'
import { createPgliteDatabase } from '@beacon/db/pglite'
import { SwitchableAiProvider } from '@beacon/ai'

export interface PgliteAssetUrls {
  readonly wasm: URL
  readonly initdbWasm: URL
  readonly fsBundle: URL
}

export interface BrowserBackendOptions {
  /** Path the web app is served from, with trailing slash: `/` or `/beacon-desk/`. */
  readonly basePath: string
  /** IndexedDB database name. Omit for an in-memory database (tests). */
  readonly indexedDbName?: string
  /**
   * Where the PGlite binaries are served. Required inside a service worker, where
   * PGlite cannot locate them through `import.meta.url`. Omit in Node.
   */
  readonly assets?: PgliteAssetUrls
  /** How often `sla.scan` runs while the worker is alive. Defaults to 60 seconds. */
  readonly slaScanIntervalMs?: number
}

export interface BrowserBackend {
  /** True for requests this backend should answer (`<basePath>api/...`). */
  handles(url: URL): boolean
  fetch(request: Request): Promise<Response>
  /** Closes the database and deletes its IndexedDB storage; the next request re-seeds. */
  reset(): Promise<void>
  /** Uses the visitor's own Anthropic key. It stays in this worker's memory only. */
  setAnthropicKey(key: string): void
  /** Returns to the demo adapters and forgets the key. */
  clearAnthropicKey(): void
}

/**
 * The composition root of the in-browser runtime: the same API, use cases and SQL as
 * the Node server, on embedded Postgres persisted to IndexedDB. Boots lazily on the
 * first request and is reused afterwards.
 */
export function createBrowserBackend(options: BrowserBackendOptions): BrowserBackend {
  const apiPrefix = `${options.basePath}api/`
  // One bus per worker: every tab shares it, so realtime works across tabs.
  const events = new InMemoryEventBus()
  // Lives as long as the worker, not the database: a reset keeps the visitor's key.
  const ai = new SwitchableAiProvider('browser')
  let booting: Promise<Booted> | null = null

  const boot = async (): Promise<Booted> => {
    const { db, client } = await createPgliteDatabase(await pgliteOptions(options))
    await migrate(db)

    const passwords = new WebCryptoPasswordHasher()
    await seedDemoData(db, { passwords, clock: systemClock })

    const application = createApplication({
      uow: new DrizzleUnitOfWork(db),
      clock: systemClock,
      ids: randomIdGenerator,
      events,
      passwords,
      sessionTokens: webCryptoSessionTokens,
      ai,
    })
    // One subscription per booted database: close() removes it, so a reset cannot double-triage.
    const stopAutoTriage = startAutoTriage(application, events)
    const stopAuditRecorder = startAuditRecorder(application, events)
    // The worker is a single visitor's own demo: sign-in limits would only protect them from themselves.
    const api = createApi({
      runtime: 'browser',
      events,
      application,
      authRateLimit: {
        emailAndIp: new NoOpRateLimiter(),
        ip: new NoOpRateLimiter(),
        clientAddress: () => null,
      },
    })

    // In-memory scheduler: jobs run only while this worker is alive, and boot re-arms them.
    const jobs = new InMemoryJobQueue()
    await registerSlaJobs(jobs, application.sla, options.slaScanIntervalMs ?? 60_000)
    await jobs.start()

    return {
      api,
      close: async () => {
        stopAutoTriage()
        stopAuditRecorder()
        await jobs.stop()
        await client.close()
      },
    }
  }

  return {
    handles: (url) => url.pathname.startsWith(apiPrefix),
    async fetch(request) {
      booting ??= boot().catch((error: unknown) => {
        booting = null // allow a retry on the next request
        throw error
      })
      const { api } = await booting
      return api.fetch(await rebase(request, options.basePath))
    },
    async reset() {
      const current = booting
      booting = null
      if (current) await (await current).close()
      if (options.indexedDbName) await deleteIndexedDbStorage(options.indexedDbName)
    },
    setAnthropicKey: (key) => ai.useClaude(key),
    clearAnthropicKey: () => ai.useDemo(),
  }
}

interface Booted {
  readonly api: ReturnType<typeof createApi>
  readonly close: () => Promise<void>
}

/** PGlite derives its IndexedDB name from ours, so delete every database that contains it. */
async function deleteIndexedDbStorage(name: string): Promise<void> {
  const databases = await indexedDB.databases()
  await Promise.all(
    databases
      .map((database) => database.name)
      .filter((dbName): dbName is string => dbName?.includes(name) ?? false)
      .map(
        (dbName) =>
          new Promise<void>((resolve, reject) => {
            const request = indexedDB.deleteDatabase(dbName)
            request.onsuccess = () => resolve()
            request.onerror = () => reject(request.error ?? new Error(`Could not delete ${dbName}`))
          }),
      ),
  )
}

/** `/beacon-desk/api/tickets` -> `/api/tickets`, preserving method, headers and body. */
async function rebase(request: Request, basePath: string): Promise<Request> {
  const url = new URL(request.url)
  url.pathname = `/${url.pathname.slice(basePath.length)}`
  const hasBody = !['GET', 'HEAD'].includes(request.method)
  return new Request(url, {
    method: request.method,
    headers: request.headers,
    ...(hasBody ? { body: await request.arrayBuffer() } : {}),
  })
}

async function pgliteOptions(options: BrowserBackendOptions): Promise<PGliteOptions> {
  const storage: PGliteOptions = options.indexedDbName
    ? { fs: new IdbFs(options.indexedDbName), relaxedDurability: true }
    : {}
  if (!options.assets) return storage

  const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
    WebAssembly.compileStreaming(fetch(options.assets.wasm)),
    WebAssembly.compileStreaming(fetch(options.assets.initdbWasm)),
    fetch(options.assets.fsBundle).then((response) => response.blob()),
  ])
  return { ...storage, pgliteWasmModule, initdbWasmModule, fsBundle }
}
