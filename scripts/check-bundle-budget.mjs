// Fails when the initial JavaScript of the demo exceeds its budget (docs/ARCHITECTURE.md#performance-budget).
// "Initial" means the HTML entry plus every chunk it imports statically. Lazy routes are dynamic
// imports, so they are not counted. Run after `npm run build -w @beacon/web`.
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'

/** Gzipped KiB allowed for the initial JS: measured 123.1 KiB when set, plus about 10%. */
export const INITIAL_JS_BUDGET_KIB = 135

const root = new URL('..', import.meta.url).pathname
const distDir = process.env.BUNDLE_DIR ?? join(root, 'apps/web/dist')

/** Walks static imports from the entry, returning every reached manifest key once. */
export function initialChunks(manifest, entryKey = 'index.html') {
  const seen = new Set()
  const stack = [entryKey]
  while (stack.length > 0) {
    const key = stack.pop()
    if (seen.has(key)) continue
    const chunk = manifest[key]
    if (!chunk) throw new Error(`Manifest has no entry for ${key}`)
    seen.add(key)
    stack.push(...(chunk.imports ?? []))
  }
  return [...seen].map((key) => manifest[key])
}

const kib = (bytes) => `${(bytes / 1024).toFixed(2)} KiB`

export function measure(manifest) {
  const files = initialChunks(manifest)
  let raw = 0
  let gzip = 0
  const rows = files.map((chunk) => {
    const bytes = readFileSync(join(distDir, chunk.file))
    const gz = gzipSync(bytes, { level: 9 }).length
    raw += bytes.length
    gzip += gz
    return { file: chunk.file, raw: bytes.length, gzip: gz }
  })
  return { rows, raw, gzip }
}

function main() {
  const manifest = JSON.parse(readFileSync(join(distDir, '.vite/manifest.json'), 'utf8'))
  const { rows, raw, gzip } = measure(manifest)
  for (const row of rows)
    console.info(`${kib(row.gzip).padStart(12)} gz  ${kib(row.raw).padStart(12)}  ${row.file}`)
  const budgetBytes = INITIAL_JS_BUDGET_KIB * 1024
  console.info(
    `Initial JS: ${kib(gzip)} gzip, ${kib(raw)} raw. Budget: ${INITIAL_JS_BUDGET_KIB} KiB gzip.`,
  )
  if (gzip > budgetBytes) {
    console.error(`Initial JS is over budget by ${kib(gzip - budgetBytes)}.`)
    process.exitCode = 1
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) main()
