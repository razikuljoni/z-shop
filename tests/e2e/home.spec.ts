import { expect, test } from '@playwright/test';

test('home renders the demo storefront', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/Z Shop/);
  await expect(
    page.getByText('AuraSound Pro Max Wireless Noise-Cancelling Headphones')
  ).toBeVisible();
  await expect(page.locator('#floating-ai-advisor-btn')).toBeVisible();
});
