import { expect, test } from '@playwright/test';

test('browse home → category → product from the database', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Genuine products/i })).toBeVisible();

  const departments = page.getByRole('navigation', { name: 'Departments' });
  await departments.getByRole('link', { name: 'Audio & Headphones' }).click();
  await expect(page).toHaveURL(/\/category\/audio-and-headphones$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Audio & Headphones' })).toBeVisible();

  const firstProduct = page.locator('main a[href^="/products/"]').first();
  const href = await firstProduct.getAttribute('href');
  expect(href).toBeTruthy();
  await firstProduct.click();

  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('No reviews yet.').first()).toBeVisible();
});

test('search finds catalog products', async ({ page }) => {
  await page.goto('/');
  const search = page.getByLabel('Search products');
  await search.fill('headphones');
  await search.press('Enter');

  await expect(page).toHaveURL(/\/search\?q=headphones$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Results for');
  await expect(page.locator('main a[href^="/products/"]').first()).toBeVisible();
});
