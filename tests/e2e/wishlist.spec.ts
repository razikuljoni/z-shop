import { expect, test } from '@playwright/test';

test('wishlist page requires a session', async ({ page }) => {
  await page.goto('/account/wishlist');
  await expect(page).toHaveURL(/\/sign-in(\?|$)/);
});

test('signed-out heart on a product goes to sign-in', async ({ page }) => {
  await page.goto('/search?q=headphones');
  await page.locator('main a[href^="/products/"]').first().click();
  await expect(page).toHaveURL(/\/products\/[^/]+/);
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeVisible();
  // The product page also shows related-product card hearts; the labelled
  // toggle is the one carrying visible text.
  await page.getByRole('button', { name: 'Add to wishlist' }).filter({ hasText: 'Add to wishlist' }).click();
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
});
