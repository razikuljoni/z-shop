import { expect, test } from '@playwright/test';

test('account pages require a session', async ({ page }) => {
  await page.goto('/account');
  await expect(page).toHaveURL(/\/sign-in(\?|$)/);
});

test('admin is closed to signed-out visitors', async ({ page }) => {
  const response = await page.goto('/admin');
  expect(response?.status()).toBe(404);
  await expect(page.getByText('Admin', { exact: true })).toHaveCount(0);
});
