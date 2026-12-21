import { expect, test } from '@playwright/test'

test.describe('app shell, theme and public pages', () => {
  test('the theme switcher changes the data-theme attribute on <html>', async ({ page }) => {
    await page.goto('./sign-in')
    const themes = page.getByRole('group', { name: 'Theme' })

    await themes.getByRole('button', { name: 'Dark' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(themes.getByRole('button', { name: 'Dark' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await themes.getByRole('button', { name: 'Light' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    // The choice survives a reload, read by the inline script before first paint.
    await themes.getByRole('button', { name: 'Dark' }).click()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  })

  test('"How this demo works" reports the browser runtime from the live health check', async ({
    page,
  }) => {
    await page.goto('./about')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('runs inside your browser')

    const runtime = page.locator('dt', { hasText: 'Runtime' }).locator('xpath=..').locator('dd')
    await expect(runtime).toHaveText('browser')
    await expect(page.getByRole('link', { name: /OpenAPI document/ })).toHaveAttribute(
      'href',
      /\/beacon-desk\/api\/openapi\.json$/,
    )
  })

  test('an unknown URL shows the 404 page', async ({ page }) => {
    await page.goto('./this-page-does-not-exist')
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  })
})

test.describe('mobile navigation', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('the drawer opens from the top bar and navigates to the about page', async ({ page }) => {
    await page.goto('./sign-in')
    await page.getByRole('button', { name: /Riley Chen/ }).click()
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()

    await page.getByRole('button', { name: 'Open navigation' }).click()
    const drawer = page.getByRole('dialog', { name: 'Navigation' })
    await expect(drawer).toBeVisible()
    await drawer.getByRole('link', { name: 'How it works' }).click()

    await expect(page.getByRole('heading', { level: 1 })).toContainText('runs inside your browser')
    await expect(drawer).toBeHidden()
  })
})
