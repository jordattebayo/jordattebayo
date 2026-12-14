import { expect, test } from '@playwright/test';

test('blog post renders without comments section or console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/hello-world/');
  await expect(page.getByRole('heading', { level: 1, name: 'Hello World' })).toBeVisible();
  await expect(page.locator('[data-comments-root], [data-comments-list]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
