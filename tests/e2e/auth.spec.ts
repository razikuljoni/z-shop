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

test('account sections require a session', async ({ page }) => {
  for (const path of ['/account/orders', '/account/addresses', '/account/wishlist', '/account/reviews', '/account/settings']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  }
});

test('invoice download requires a session', async ({ page }) => {
  await page.goto('/account/orders/ZS-TEST/invoice');
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
});
