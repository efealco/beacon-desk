import { expect, test, type Page } from '@playwright/test'

/** Signs in through a demo persona button and waits for the app shell. */
async function signInAs(page: Page, persona: RegExp) {
  await page.goto('./sign-in')
  await page.getByRole('button', { name: persona }).click()
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible()
}

const unique = (label: string) =>
  `${label} ${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

test.describe('agent workspace', () => {
  test('an agent opens a ticket, posts a reply and an internal note, and changes the status', async ({
    page,
  }) => {
    await signInAs(page, /Sam Rivera/)
    const subject = unique('Printer on floor 3 jams')

    await page.getByRole('button', { name: 'New ticket' }).click()
    await page.getByLabel('Subject').fill(subject)
    await page.getByLabel('Description').fill('It jams on every second page.')
    await page.getByRole('button', { name: 'Create ticket' }).click()

    await page.getByRole('link', { name: subject }).click()
    await expect(page.getByRole('heading', { level: 1, name: subject })).toBeVisible()
    // The SLA and AI panels are mounted in the side panel for staff.
    await expect(page.getByRole('region', { name: 'SLA timers' })).toBeVisible()

    // Internal note: switch to the tab, then post.
    await page.getByRole('tab', { name: 'Internal note' }).click()
    await page.getByLabel('Internal note (staff only)').fill('Checked the fuser, looks worn.')
    await page
      .getByRole('form', { name: 'Internal note' })
      .getByRole('button', { name: 'Internal note' })
      .click()
    await expect(page.getByText('Internal note', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Checked the fuser, looks worn.')).toBeVisible()

    // Public reply: the default tab.
    await page.getByRole('tab', { name: 'Reply' }).click()
    await page.getByLabel('Reply to the requester').fill('We are sending a technician on Monday.')
    await page.getByRole('form', { name: 'Reply' }).getByRole('button', { name: 'Reply' }).click()
    await expect(page.getByText('We are sending a technician on Monday.')).toBeVisible()

    // Authors are named on each message.
    const conversation = page.getByRole('region', { name: 'Conversation' })
    await expect(conversation.getByText('Sam Rivera', { exact: true }).first()).toBeVisible()

    // Status change: optimistic, and the control reflects the saved value.
    await page.getByLabel('Status').selectOption('pending')
    await expect(page.getByLabel('Status')).toHaveValue('pending')
    await expect(page.getByLabel('Status').locator('option:checked')).toHaveText('Pending')
  })

  test('the inbox keyboard shortcuts and saved views work from the URL', async ({ page }) => {
    await signInAs(page, /Sam Rivera/)
    const list = page.getByRole('list', { name: 'Tickets' })
    await expect(list).toBeVisible()

    await page.getByRole('button', { name: 'Urgent' }).click()
    await expect(page).toHaveURL(/view=urgent/)
    await expect(page.getByRole('button', { name: 'Urgent' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await page.reload()
    await expect(page.getByRole('button', { name: 'Urgent' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await page.keyboard.press('/')
    await expect(page.getByRole('searchbox', { name: 'Search tickets' })).toBeFocused()
  })
})

test.describe('requester portal', () => {
  test('a requester sees knowledge base suggestions before submitting a request', async ({
    page,
  }) => {
    await signInAs(page, /Riley Chen/)
    await page.getByRole('link', { name: 'New request' }).click()

    await page.getByLabel('Subject').fill('webhook payment failed')
    await expect(
      page.getByRole('list', { name: 'Suggested articles' }).getByRole('link', {
        name: 'Webhook delivery delays and retries',
      }),
    ).toBeVisible()

    await page.getByLabel('Subject').fill('Duplicate charge refund')
    const suggestions = page.getByRole('list', { name: 'Suggested articles' })
    await expect(
      suggestions.getByRole('link', { name: 'Duplicate charges and how refunds work' }),
    ).toBeVisible()

    const subject = unique('Duplicate charge refund request')
    await page.getByLabel('Subject').fill(subject)
    await page.getByLabel('Details').fill('I was charged twice for order 1042.')
    await page.getByRole('button', { name: 'Send request' }).click()

    await expect(page.getByRole('heading', { level: 1, name: subject })).toBeVisible()
    // Requesters never see the internal-note composer tab.
    await expect(page.getByRole('tab', { name: 'Internal note' })).toHaveCount(0)
  })
})

test.describe('admin members', () => {
  test('an admin adds a member who then appears in the list', async ({ page }) => {
    await signInAs(page, /Jonas Weber/)
    await page.getByRole('link', { name: 'Members' }).click()
    await expect(page.getByRole('list', { name: 'Members' })).toBeVisible()

    const email = `agent-${Date.now().toString(36)}@lumen.example`
    await page.getByRole('button', { name: 'Add member' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add member' })
    await dialog.getByLabel('Name').fill('Taylor Test')
    await dialog.getByLabel('Email').fill(email)
    await dialog.getByLabel('Initial password').fill('a-long-initial-password')
    await dialog.getByRole('button', { name: 'Add member' }).click()

    await expect(
      page.getByRole('list', { name: 'Members' }).getByText('Taylor Test', { exact: true }),
    ).toBeVisible()
  })
})

test.describe('sign-up', () => {
  test('a new organization owner can sign up and lands in the inbox', async ({ page }) => {
    await page.goto('./sign-in')
    await page.getByRole('link', { name: 'Create a workspace' }).click()

    await page.getByLabel('Your name').fill('Test Owner')
    await page.getByLabel('Work email').fill(`owner-${Date.now().toString(36)}@example.org`)
    await page.getByLabel('Password', { exact: true }).fill('correct horse battery')
    await page.getByLabel('Organization name').fill('Test Org')
    await page.getByRole('button', { name: 'Create workspace' }).click()

    await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible({
      timeout: 30_000,
    })
  })
})
