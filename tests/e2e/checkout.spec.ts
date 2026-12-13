import { expect, test } from '@playwright/test';

test('checkout requires a session', async ({ page }) => {
  await page.goto('/checkout');
  // Clerk may normalise the redirect target; accept the encoded or literal form.
  await expect(page).toHaveURL(/\/sign-in\?redirect_url=(%2F|\/)checkout$/);
});

test('order confirmation requires a session', async ({ page }) => {
  await page.goto('/checkout/success?number=ZS-NOPE');
  await expect(page).toHaveURL(/\/sign-in/);
});
