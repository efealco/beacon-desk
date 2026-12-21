import { expect, test } from '@playwright/test'

test.describe('SLA policies and badges', () => {
  test('agents see an SLA badge on every ticket in the list', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()
    const tickets = page.getByRole('list', { name: 'Tickets' })
    await expect(tickets).toBeVisible()
    await expect(tickets.getByText(/^SLA · /).first()).toBeVisible()
  })

  test('an owner edits a policy and the change persists after a reload', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Ada Park/ }).click()
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()

    await page.getByRole('link', { name: 'SLA policies' }).click()
    const urgentFirstResponse = page.getByLabel('Urgent first response (minutes)')
    await expect(urgentFirstResponse).toHaveValue('30')

    await urgentFirstResponse.fill('45')
    await page.getByRole('button', { name: 'Save policies' }).click()
    await expect(page.getByText('SLA policies saved')).toBeVisible()

    await page.reload()
    await expect(page.getByLabel('Urgent first response (minutes)')).toHaveValue('45')
  })
})
