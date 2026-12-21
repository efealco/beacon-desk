import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { build } from 'esbuild'
import type { Plugin } from 'vite'

/**
 * Builds `src/sw.ts` (the in-browser API runtime) as a classic, self-contained service
 * worker and serves the PGlite binaries next to it.
 *
 * Why esbuild instead of a second Vite entry: a service worker must be one classic script
 * at a stable URL (`<base>sw.js`), not a hashed ES module chunk.
 */
const require = createRequire(import.meta.url)
const PGLITE_DIST = dirname(require.resolve('@electric-sql/pglite'))
const PGLITE_ASSETS = ['pglite.wasm', 'initdb.wasm', 'pglite.data'] as const
const SW_ENTRY = new URL('../src/sw.ts', import.meta.url).pathname

async function bundleServiceWorker(minify: boolean): Promise<string> {
  const result = await build({
    entryPoints: [SW_ENTRY],
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    target: 'es2023',
    minify,
    sourcemap: minify ? false : 'inline',
    // PGlite references node built-ins behind runtime checks that never run in a browser.
    external: ['node:*'],
    define: { 'import.meta.url': 'self.location.href' },
    logLevel: 'warning',
  })
  return result.outputFiles[0]?.text ?? ''
}

export function serviceWorkerPlugin(): Plugin {
  let base = '/'
  return {
    name: 'beacon:service-worker',
    configResolved(config) {
      base = config.base
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (path === `${base}sw.js`) {
          res.setHeader('content-type', 'text/javascript')
          res.setHeader('service-worker-allowed', base)
          res.end(await bundleServiceWorker(false))
          return
        }
        const asset = PGLITE_ASSETS.find((name) => path === `${base}pglite/${name}`)
        if (asset) {
          res.setHeader(
            'content-type',
            asset.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream',
          )
          res.end(readFileSync(join(PGLITE_DIST, asset)))
          return
        }
        next()
      })
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: await bundleServiceWorker(true) })
      for (const name of PGLITE_ASSETS) {
        this.emitFile({
          type: 'asset',
          fileName: `pglite/${name}`,
          source: readFileSync(join(PGLITE_DIST, name)),
        })
      }
    },
  }
}
