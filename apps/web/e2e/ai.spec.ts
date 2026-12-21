import { expect, test } from '@playwright/test'

/**
 * AI assistance with the demo provider (no key): suggestions are generated locally, labelled
 * as demo, and change the ticket only after a person accepts them.
 */
const TICKET = 'Checkout fails with error 502 since this morning'

test.describe('AI assistance (demo provider)', () => {
  test('an agent requests triage and a reply draft, then accepts both', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()
    await page.getByRole('link', { name: 'AI assistant' }).click()

    await page
      .getByRole('combobox', { name: 'Ticket', exact: true })
      .selectOption({ label: TICKET })
    await page.getByRole('button', { name: 'Suggest triage' }).click()

    const triage = page.getByRole('article', { name: 'Triage suggestion' })
    await expect(triage.getByText('Demo AI')).toBeVisible()
    await expect(triage.getByText('Suggested priority')).toBeVisible()
    await triage.getByRole('button', { name: 'Set priority' }).click()
    await expect(triage.getByText('accepted')).toBeVisible()

    await page.getByRole('button', { name: 'Draft reply' }).click()
    const draft = page.getByRole('article', { name: 'Reply draft' })
    await expect(draft.getByRole('textbox', { name: 'Reply to the customer' })).toBeVisible()
    await draft.getByRole('button', { name: /Post (edited )?reply/ }).click()
    await expect(draft.getByText('accepted')).toBeVisible()
  })

  test('a reply can be edited before it is posted', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()
    await page.getByRole('link', { name: 'AI assistant' }).click()
    await page
      .getByRole('combobox', { name: 'Ticket', exact: true })
      .selectOption({ label: TICKET })

    await page.getByRole('button', { name: 'Draft reply' }).click()
    const draft = page.getByRole('article', { name: 'Reply draft' })
    await draft
      .getByRole('textbox', { name: 'Reply to the customer' })
      .fill('We are on it and will update you shortly.')
    await draft.getByRole('button', { name: 'Post edited reply' }).click()
    await expect(draft.getByText('accepted')).toBeVisible()
  })

  test('a requester is told AI assistance is for staff', async ({ page }) => {
    await page.goto('./sign-in')
    await page.getByRole('button', { name: /Riley Chen/ }).click()
    // Requesters have no nav entry; the page still explains itself when opened directly.
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'AI assistant' })).toHaveCount(0)
    await page.goto('./ai')
    await expect(page.getByRole('heading', { name: 'AI assistance is for staff' })).toBeVisible()
  })

  test('the provider dialog returns to demo AI and never shows a stored key', async ({ page }) => {
    await page.goto('./')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()
    await page.getByRole('link', { name: 'AI assistant' }).click()
    await page.getByRole('button', { name: 'AI provider' }).click()

    await expect(page.getByLabel('Anthropic API key')).toHaveAttribute('type', 'password')
    await page.getByRole('button', { name: 'Use demo AI' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Demo AI is active.' })).toBeVisible()

    const stored = await page.evaluate(
      () => JSON.stringify({ ...sessionStorage }) + JSON.stringify({ ...localStorage }),
    )
    expect(stored).not.toContain('sk-ant')
  })
})
