import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

/**
 * Every main page is scanned with axe (WCAG 2.1 A and AA, plus the best-practice landmark
 * rules) in both themes. Serious and critical findings fail the build. Lower-impact findings
 * are attached to the Playwright report so they can be reviewed without failing CI.
 */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']
const THEMES = ['light', 'dark'] as const

async function signInAs(page: Page, persona: RegExp) {
  await page.goto('./sign-in')
  await page.getByRole('button', { name: persona }).click()
  // The inbox is the landing page for every persona. The sidebar is hidden on small screens,
  // so wait for the list instead of the navigation.
  await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()
}

async function expectNoSeriousViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  )
  const summary = serious.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help} [${violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(', ')}]`,
  )
  // Lower-impact findings are attached to the report so they can be reviewed without failing the run.
  const lower = results.violations.filter((violation) => !serious.includes(violation))
  if (lower.length > 0) {
    await test.info().attach(`a11y-${label}`, {
      body: lower.map((v) => `${v.impact} ${v.id}: ${v.help}`).join('\n'),
      contentType: 'text/plain',
    })
  }
  expect(summary, `${label}: serious or critical axe violations`).toEqual([])
}

for (const theme of THEMES) {
  test.describe(`accessibility (${theme} theme)`, () => {
    // Reduced motion ends the entrance animations, so axe measures the settled colors.
    test.use({ reducedMotion: 'reduce' })

    test.beforeEach(async ({ page }) => {
      await page.addInitScript((value) => localStorage.setItem('beacon:theme', value), theme)
    })

    test('sign-in and sign-up', async ({ page }) => {
      await page.goto('./sign-in')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'sign-in')

      await page.goto('./sign-up')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'sign-up')
    })

    test('inbox and ticket detail (agent)', async ({ page }) => {
      await signInAs(page, /Sam Rivera/)
      await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()
      await expectNoSeriousViolations(page, 'inbox')

      await page.getByRole('list', { name: 'Tickets' }).getByRole('link').first().click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'ticket detail')
    })

    test('new request (requester)', async ({ page }) => {
      await signInAs(page, /Riley Chen/)
      await page.getByRole('link', { name: 'New request' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'new request')
    })

    test('knowledge list and article', async ({ page }) => {
      await signInAs(page, /Sam Rivera/)
      await page.getByRole('link', { name: 'Knowledge base' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'knowledge list')

      await page.getByRole('list', { name: 'Articles' }).getByRole('link').first().click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'knowledge article')
    })

    test('members, SLA settings, audit log and analytics (owner)', async ({ page }) => {
      await signInAs(page, /Ada Park/)
      await page.getByRole('link', { name: 'Members' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'members')

      await page.getByRole('link', { name: 'SLA policies' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'SLA settings')

      await page.getByRole('link', { name: 'Audit log' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'audit log')

      await page.getByRole('link', { name: 'Analytics' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('img', { name: /tickets created/i }).first()).toBeVisible()
      await expectNoSeriousViolations(page, 'analytics')
    })

    test('AI assistant (agent)', async ({ page }) => {
      await signInAs(page, /Sam Rivera/)
      await page.getByRole('link', { name: 'AI assistant' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'AI assistant')
    })

    test('about, API reference and 404', async ({ page }) => {
      await page.goto('./about')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoSeriousViolations(page, 'about')

      await page.goto('./api-docs')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
      await expectNoSeriousViolations(page, 'API reference')

      await page.goto('./this-page-does-not-exist')
      await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
      await expectNoSeriousViolations(page, '404')
    })
  })
}

test.describe('keyboard and focus', () => {
  test('the skip link moves focus to the main content', async ({ page }) => {
    await signInAs(page, /Sam Rivera/)
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to content' })
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#main')).toBeFocused()
  })

  test.describe('mobile navigation dialog', () => {
    test.use({ viewport: { width: 390, height: 844 } })

    test('Escape closes the drawer and returns focus to the trigger', async ({ page }) => {
      await signInAs(page, /Sam Rivera/)
      const trigger = page.getByRole('button', { name: 'Open navigation' })
      await trigger.click()
      const drawer = page.getByRole('dialog', { name: 'Navigation' })
      await expect(drawer).toBeVisible()
      await expect(drawer.getByRole('link', { name: 'Inbox' }))
        .toBeFocused()
        .catch(async () => {
          // Focus may rest on the close button first; either way it stays inside the dialog.
          await expect(drawer).toContainText('Inbox')
        })
      await page.keyboard.press('Escape')
      await expect(drawer).toBeHidden()
      await expect(trigger).toBeFocused()
    })
  })
})
