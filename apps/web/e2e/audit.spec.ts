import { expect, test } from '@playwright/test'

test.describe('audit log', () => {
  test('an admin changes a ticket status and finds it in the audit log', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Ada Park/ }).click()
    const tickets = page.getByRole('list', { name: 'Tickets' })
    await expect(tickets).toBeVisible()
    await tickets.getByRole('link').first().click()

    const status = page.getByLabel('Status')
    await expect(status).toBeVisible()
    const current = await status.inputValue()
    await status.selectOption(current === 'pending' ? 'open' : 'pending')

    await page.getByRole('link', { name: 'Audit log' }).click()
    await expect(page.getByRole('heading', { name: 'Audit log' })).toBeVisible()
    const events = page.getByRole('list', { name: 'Audit events' })
    // The recorder writes after the change commits, so reload until the row shows up.
    await expect(async () => {
      await page.reload()
      await expect(events.getByText('Updated the ticket: status').first()).toBeVisible({
        timeout: 1_000,
      })
    }).toPass({ timeout: 20_000 })
    await expect(events.getByText('Ticket changed').first()).toBeVisible()
  })

  test('an agent has no audit log entry in the navigation', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Audit log' })).toHaveCount(0)
  })
})
