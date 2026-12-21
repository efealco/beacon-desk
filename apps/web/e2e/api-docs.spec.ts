import { expect, test } from '@playwright/test'

/** The public API reference renders the live OpenAPI document, served by the Service Worker. */
test.describe('API reference', () => {
  test('is linked from About and lists the live endpoints', async ({ page }) => {
    await page.goto('./about')
    await page.getByRole('link', { name: /API reference/ }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'API reference' })).toBeVisible()
    const tickets = page.getByRole('heading', { level: 2, name: 'Tickets' })
    await expect(tickets).toBeVisible()

    const operation = page.locator('details', { hasText: '/api/tickets' }).first()
    await expect(operation).toContainText('GET')
    await operation.locator('summary').click()
    await expect(operation).toContainText('Responses')
  })

  test('makes no third-party requests', async ({ page, baseURL }) => {
    const origin = new URL(String(baseURL)).origin
    const external: string[] = []
    page.on('request', (request) => {
      if (new URL(request.url()).origin !== origin) external.push(request.url())
    })
    await page.goto('./api-docs')
    await expect(page.getByRole('heading', { level: 1, name: 'API reference' })).toBeVisible()
    expect(external).toEqual([])
  })
})
