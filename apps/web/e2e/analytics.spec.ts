import { expect, test } from '@playwright/test'

/**
 * Analytics dashboard in the browser demo: owners and admins see the figures and the chart,
 * agents and requesters get no entry and no data.
 */
test.describe('analytics dashboard', () => {
  test('the owner opens the dashboard, sees the KPIs and the volume chart', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Ada Park/ }).click()
    await page.getByRole('link', { name: 'Analytics' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Analytics' })).toBeVisible()
    await expect(page.getByText('Median first response')).toBeVisible()
    await expect(page.getByText('SLA: first response')).toBeVisible()
    await expect(page.getByText('AI acceptance rate')).toBeVisible()
    await expect(page.getByText('AI spend (estimated)')).toBeVisible()

    const chart = page.getByRole('img', { name: /tickets created from .* to .*\./ })
    await expect(chart).toBeVisible()
    await expect(page.getByRole('table', { name: 'Tickets created per day' })).toHaveCount(1)
    await expect(page.getByRole('table', { name: 'Backlog by status' })).toHaveCount(1)
  })

  test('the range selector changes the window and stays in the URL', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Ada Park/ }).click()
    await page.getByRole('link', { name: 'Analytics' }).click()

    await page.getByLabel('Range').selectOption({ label: 'Last 7 days' })
    await expect(page).toHaveURL(/\/analytics\?range=7/)
    await expect(page.getByText(/\(7 days, UTC\)/)).toBeVisible()
    await expect(
      page.getByRole('table', { name: 'Tickets created per day' }).getByRole('row'),
    ).toHaveCount(8)
  })

  test('an agent has no analytics entry and is told the page is for owners and admins', async ({
    page,
  }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Analytics' })).toHaveCount(0)

    await page.goto('./analytics')
    await expect(
      page.getByRole('heading', { name: 'Analytics is for owners and admins' }),
    ).toBeVisible()
    await expect(page.getByRole('img', { name: /tickets created/ })).toHaveCount(0)
  })
})
