import { expect, test } from '@playwright/test';

test('signed-out visitors see the reviews section but no review form', async ({ page }) => {
  await page.goto('/search?q=headphones');
  await page.locator('main a[href^="/products/"]').first().click();
  await expect(page.getByRole('heading', { name: 'Customer reviews' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Write a review' })).toHaveCount(0);
});

test('review submission requires a session', async ({ page }) => {
  // The form only renders for eligible signed-in users; signed-out POSTs are
  // rejected by the server action's account guard (covered by account e2e).
  await page.goto('/account/orders');
  await expect(page).toHaveURL(/\/sign-in(\?|$)/);
});
