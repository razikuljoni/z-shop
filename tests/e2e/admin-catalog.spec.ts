import { expect, test } from '@playwright/test';

test('admin product editor requires admin', async ({ page }) => {
  const response = await page.goto('/admin/products/new');
  expect(response?.status()).toBe(404);
});

test('admin product edit page requires admin', async ({ page }) => {
  const response = await page.goto('/admin/products/some-id/edit');
  expect(response?.status()).toBe(404);
});
