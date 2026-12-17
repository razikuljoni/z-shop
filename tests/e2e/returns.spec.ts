import { expect, test } from '@playwright/test';

test('return requests require a session (orders page)', async ({ page }) => {
  await page.goto('/account/orders');
  await expect(page).toHaveURL(/\/sign-in(\?|$)/);
});
