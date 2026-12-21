import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

/**
 * Writes the README screenshots to docs/screenshots/ and a short GIF of the triage flow.
 * Idempotent: each run overwrites the same file names. Motion is reduced for the stills, so
 * every capture shows settled state; the GIF keeps motion so the flow reads naturally.
 */
const OUT = fileURLToPath(new URL('../../../docs/screenshots/', import.meta.url))
const TICKET = 'Checkout fails with error 502 since this morning'

async function signInAs(page: Page, persona: RegExp) {
  await page.goto('./sign-in')
  await page.getByRole('button', { name: persona }).click()
  await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()
}

function shot(name: string) {
  return join(OUT, name)
}

test.beforeAll(() => {
  mkdirSync(OUT, { recursive: true })
})

test.describe('stills', () => {
  test.describe.configure({ mode: 'serial' })
  test.use({ reducedMotion: 'reduce' })

  test('sign-in with the demo personas', async ({ page }) => {
    await page.goto('./sign-in')
    await expect(page.getByRole('button', { name: /Sam Rivera/ })).toBeVisible()
    await page.screenshot({ path: shot('sign-in.png') })
  })

  test('inbox (light)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('beacon:theme', 'light'))
    await signInAs(page, /Sam Rivera/)
    await page.screenshot({ path: shot('inbox.png') })
  })

  test('inbox (dark)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('beacon:theme', 'dark'))
    await signInAs(page, /Sam Rivera/)
    await page.screenshot({ path: shot('inbox-dark.png') })
  })

  test('ticket detail with SLA timers and an AI triage suggestion', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('beacon:theme', 'light'))
    // Taller than the other stills so the AI suggestion card under the SLA timers fits.
    await page.setViewportSize({ width: 1440, height: 1180 })
    await signInAs(page, /Sam Rivera/)
    await page.getByRole('link', { name: TICKET }).click()
    await expect(page.getByRole('heading', { level: 1, name: TICKET })).toBeVisible()
    await page.getByRole('button', { name: 'Suggest triage' }).click()
    await expect(page.getByRole('article', { name: 'Triage suggestion' })).toBeVisible()
    await page.screenshot({ path: shot('ticket-ai-triage.png') })
  })

  test('analytics dashboard (dark)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('beacon:theme', 'dark'))
    await signInAs(page, /Ada Park/)
    await page.getByRole('link', { name: 'Analytics' }).click()
    await expect(page.getByRole('img', { name: /tickets created/i }).first()).toBeVisible()
    await page.screenshot({ path: shot('analytics-dark.png') })
  })

  test('requester new request with knowledge base suggestions', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('beacon:theme', 'light'))
    await signInAs(page, /Riley Chen/)
    await page.getByRole('link', { name: 'New request' }).click()
    await page.getByLabel('Subject').fill('Duplicate charge refund')
    await expect(
      page
        .getByRole('list', { name: 'Suggested articles' })
        .getByRole('link', { name: 'Duplicate charges and how refunds work' }),
    ).toBeVisible()
    await page.screenshot({ path: shot('new-request.png') })
  })

  test('knowledge base search', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('beacon:theme', 'light'))
    await signInAs(page, /Sam Rivera/)
    await page.getByRole('link', { name: 'Knowledge base' }).click()
    await page.getByLabel('Search articles').fill('refund')
    // The search is debounced: wait for the ranked results, not the unfiltered list.
    await expect(page).toHaveURL(/[?&]q=refund\b/)
    await expect(page.getByRole('list', { name: 'Articles' }).getByRole('link').first()).toHaveText(
      'Duplicate charges and how refunds work',
    )
    await page.screenshot({ path: shot('knowledge-search.png') })
  })

  test('architecture diagram on the about page', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('beacon:theme', 'light'))
    await page.goto('./about')
    const section = page.getByRole('region', { name: 'One backend, two runtimes' })
    await expect(section).toBeVisible()
    await section.screenshot({ path: shot('architecture.png') })
  })
})

/**
 * Builds the GIF from one still per step, each held for a few seconds, and the system ffmpeg.
 * Frames are screenshots rather than a Playwright video: video capture needs a separate
 * ffmpeg download that is not always available.
 */
test('GIF: sign in, open a ticket, suggest triage and accept', async ({ browser }, testInfo) => {
  test.skip(
    spawnSync('ffmpeg', ['-version']).status !== 0,
    'ffmpeg is not installed: the GIF is skipped. The stills are unaffected.',
  )
  const baseURL = String(testInfo.project.use.baseURL)
  const workDir = join(tmpdir(), `beacon-gif-${process.pid}`)
  mkdirSync(workDir, { recursive: true })
  const context = await browser.newContext({
    baseURL,
    serviceWorkers: 'allow',
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  })
  const page = await context.newPage()
  await page.addInitScript(() => localStorage.setItem('beacon:theme', 'light'))

  const frames: { file: string; seconds: number }[] = []
  const snap = async (name: string, seconds: number) => {
    const file = join(workDir, `${String(frames.length).padStart(2, '0')}-${name}.png`)
    await page.screenshot({ path: file })
    frames.push({ file, seconds })
  }

  await page.goto('./sign-in')
  await expect(page.getByRole('button', { name: /Sam Rivera/ })).toBeVisible()
  await snap('sign-in', 2)
  await page.getByRole('button', { name: /Sam Rivera/ }).click()
  await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()
  await snap('inbox', 2)
  await page.getByRole('link', { name: TICKET }).click()
  await expect(page.getByRole('heading', { level: 1, name: TICKET })).toBeVisible()
  await snap('ticket', 2.5)
  await page.getByRole('button', { name: 'Suggest triage' }).click()
  await expect(page.getByRole('article', { name: 'Triage suggestion' })).toBeVisible()
  await snap('triage', 3)
  await page.getByRole('button', { name: 'Set priority' }).click()
  await expect(
    page.getByRole('article', { name: 'Triage suggestion' }).getByText('accepted'),
  ).toBeVisible()
  await snap('accepted', 4)
  await context.close()

  // ffmpeg concat list: each frame is shown for its own duration; the last frame is repeated.
  const list = frames
    .map((frame) => `file '${frame.file}'\nduration ${frame.seconds}`)
    .concat(`file '${frames[frames.length - 1]?.file ?? ''}'`)
    .join('\n')
  const listFile = join(workDir, 'frames.txt')
  writeFileSync(listFile, `${list}\n`)
  const palette = join(workDir, 'palette.png')
  const gif = join(workDir, 'triage-flow.gif')
  const scale = 'scale=960:-1:flags=lanczos'
  const concat = ['-f', 'concat', '-safe', '0', '-i', listFile]
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    ...concat,
    '-vf',
    `${scale},palettegen`,
    palette,
  ])
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    ...concat,
    '-i',
    palette,
    '-lavfi',
    `${scale}[x];[x][1:v]paletteuse`,
    '-loop',
    '0',
    gif,
  ])
  renameSync(gif, shot('triage-flow.gif'))
  rmSync(workDir, { recursive: true, force: true })
})
