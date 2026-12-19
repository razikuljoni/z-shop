import { expect, test } from '@playwright/test';

test('guest can open the cart page', async ({ page }) => {
  await page.goto('/cart');
  await expect(page.getByRole('heading', { level: 1, name: /your cart/i })).toBeVisible();
});

test('guest can add a product to the cart from the product page', async ({ page }) => {
  await page.goto('/search?q=headphones');
  await page.locator('main a[href^="/products/"]').first().click();
  await expect(page).toHaveURL(/\/products\/[^/]+/);
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.getByRole('dialog', { name: /added to cart/i })).toBeVisible();
});
