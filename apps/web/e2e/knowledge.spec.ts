import { expect, test } from '@playwright/test'

test.describe('knowledge base search', () => {
  test('ranks the article about refunds first and leaves unrelated articles out', async ({
    page,
  }) => {
    await page.goto('./sign-in')
    await page.getByRole('button', { name: /Sam Rivera/ }).click()
    await page.getByRole('link', { name: 'Knowledge base' }).click()

    await page.getByLabel('Search articles').fill('refund')
    // The search is debounced and kept in the URL; wait for it before reading the list.
    await expect(page).toHaveURL(/[?&]q=refund\b/)

    const titles = page.getByRole('list', { name: 'Articles' }).getByRole('link')
    await expect(titles.first()).toHaveText('Duplicate charges and how refunds work')
    await expect(titles.filter({ hasText: 'Data retention policy' })).toHaveCount(0)
  })
})
