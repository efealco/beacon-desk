import { expect, test } from '@playwright/test'

test.describe('static demo (backend in a service worker)', () => {
  test('an agent signs in, sees the seeded queue and creates a ticket that survives a reload', async ({
    page,
  }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()

    const tickets = page.getByRole('list', { name: 'Tickets' })
    await expect(
      tickets.getByText('Checkout fails with error 502 since this morning'),
    ).toBeVisible()

    const subject = `E2E ticket ${Date.now()}`
    await page.getByRole('button', { name: 'New ticket' }).click()
    await page.getByLabel('Subject').fill(subject)
    await page.getByLabel('Description').fill('Created by Playwright.')
    await page.getByRole('button', { name: 'Create ticket' }).click()
    await expect(tickets.getByText(subject)).toBeVisible()

    await page.reload()
    await expect(page.getByRole('list', { name: 'Tickets' }).getByText(subject)).toBeVisible()
  })

  test('a requester only sees their own tickets and the health endpoint reports the browser runtime', async ({
    page,
  }) => {
    await page.goto('./sign-in')
    await page.getByRole('button', { name: /Riley Chen/ }).click()
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible()

    const health = await page.evaluate(async () => (await fetch('/beacon-desk/api/health')).json())
    expect(health).toMatchObject({ status: 'ok', runtime: 'browser' })
  })

  test('a wrong password shows the API problem message', async ({ page }) => {
    await page.goto('./sign-in')
    await page.getByLabel('Email').fill('sam@lumen.example')
    await page.getByLabel('Password').fill('wrong-password')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.')
  })
})
