import { expect, test } from '@playwright/test'

test.describe('realtime updates (SSE through the service worker)', () => {
  test('a ticket created in one tab appears in another tab without a reload', async ({ page }) => {
    // Two tabs share one context, so they share the service worker, its database and its bus.
    const agentA = page
    const agentB = await page.context().newPage()

    for (const tab of [agentA, agentB]) {
      await tab.goto('./')
      await tab.getByRole('button', { name: /Sam Rivera/ }).click()
      await expect(tab.getByRole('list', { name: 'Tickets' })).toBeVisible()
      await expect(tab.getByRole('status', { name: 'Realtime updates: Live' })).toBeVisible({
        timeout: 10_000,
      })
    }

    const subject = `Realtime ticket ${Date.now()}`
    await agentA.getByRole('button', { name: 'New ticket' }).click()
    await agentA.getByLabel('Subject').fill(subject)
    await agentA.getByLabel('Description').fill('Created in the first tab.')
    await agentA.getByRole('button', { name: 'Create ticket' }).click()
    await expect(agentA.getByRole('list', { name: 'Tickets' }).getByText(subject)).toBeVisible()

    // No reload on tab B: the stream must invalidate its list.
    await expect(agentB.getByRole('list', { name: 'Tickets' }).getByText(subject)).toBeVisible({
      timeout: 5_000,
    })
  })
})
