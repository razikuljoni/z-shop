import { expect, test } from '@playwright/test';

test('cart requires a session', async ({ page }) => {
  await page.goto('/cart');
  // Clerk may normalise the redirect target; accept the encoded or literal form.
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=(%2F|\/)cart$/);
});

test('signed-out visitors are asked to sign in before adding', async ({ page }) => {
  await page.goto('/search?q=headphones');
  await page.locator('main a[href^="/products/"]').first().click();

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in to add to cart' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to cart' })).toHaveCount(0);
});
