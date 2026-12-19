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
  const response = await page.goto('/account/orders/ZS-TEST/invoice');
  // With Clerk keys the middleware redirects to sign-in; without them the
  // route handler itself fails closed with 401.
  if (response?.status() === 401) {
    expect(page.url()).toContain('/account/orders/ZS-TEST/invoice');
  } else {
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
  }
});
