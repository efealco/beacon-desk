// Enforces the dependency rule between workspaces (docs/ARCHITECTURE.md#dependency-rule).
// A workspace may import another @beacon/* package only if it is listed below.
// `import type` is allowed where marked, because types vanish at runtime.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const ALLOWED = {
  'packages/domain': [],
  'packages/application': ['domain'],
  'packages/contracts': ['domain'],
  'packages/db': ['domain', 'application'],
  'packages/ai': ['domain', 'application'],
  'packages/api': ['domain', 'application', 'contracts', { name: 'db', testsOnly: true }],
  'packages/runtime-browser': ['domain', 'application', 'db', 'ai', 'api'],
  'apps/server': ['domain', 'application', 'db', 'ai', 'api'],
  'apps/web': ['domain', 'contracts', 'runtime-browser', { name: 'api', typeOnly: true }],
}

const root = new URL('..', import.meta.url).pathname
const IMPORT = /^\s*(import|export)\s+(type\s+)?[^'"]*?from\s+['"]@beacon\/([a-z-]+)[^'"]*['"]/gm
const isTest = (file) =>
  /\.(test|spec)\.tsx?$/.test(file) || file.includes('/testing/') || file.includes('/e2e/')

function* sourceFiles(dir) {
  for (const entry of readdirSync(dir)) {
    if (['node_modules', 'dist', 'migrations'].includes(entry)) continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) yield* sourceFiles(path)
    else if (/\.(ts|tsx)$/.test(entry)) yield path
  }
}

const violations = []
for (const [workspace, rules] of Object.entries(ALLOWED)) {
  const own = workspace.split('/')[1]
  for (const file of sourceFiles(join(root, workspace, 'src'))) {
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(IMPORT)) {
      const [, , typeOnly, target] = match
      if (target === own) continue
      const rule = rules.find((r) => (typeof r === 'string' ? r : r.name) === target)
      const ok =
        rule !== undefined &&
        (typeof rule === 'string' ||
          (rule.typeOnly && typeOnly) ||
          (rule.testsOnly && isTest(file)))
      if (!ok)
        violations.push(`${relative(root, file)}: ${workspace} must not import @beacon/${target}`)
    }
  }
}

if (violations.length > 0) {
  console.error(`Dependency rule violated:\n  ${violations.join('\n  ')}`)
  process.exit(1)
}
console.info('Dependency rule: OK')
