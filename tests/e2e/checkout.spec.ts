import { expect, test } from '@playwright/test';

test('empty checkout shows the empty-cart state', async ({ page }) => {
  await page.goto('/checkout');
  await expect(page.getByRole('heading', { level: 1, name: 'Checkout' })).toBeVisible();
  await expect(page.getByText('Your cart is empty.')).toBeVisible();
});

test('order confirmation hides unknown orders', async ({ page }) => {
  await page.goto('/checkout/success?number=ZS-NOPE');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await expect(page.getByText('ZS-NOPE')).toHaveCount(0);
});

test('guest can place a cash-on-delivery order and track it', async ({ page }) => {
  const phone = `017${String(Date.now()).slice(-8)}`;
  await page.goto('/search?q=headphones');
  await page.locator('main a[href^="/products/"]').first().click();
  await expect(page).toHaveURL(/\/products\/[^/]+/);
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.getByRole('dialog', { name: /added to cart/i })).toBeVisible();

  await page.goto('/checkout');
  await expect(page.locator('#fullName')).toBeVisible();
  await page.fill('#fullName', 'Guest Buyer');
  await page.fill('#phone', '12345');
  await page.fill('#address', 'House 12, Road 3, Block B');
  await page.selectOption('#district', 'Dhaka');
  await expect(page.getByText('৳60').first()).toBeVisible();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.locator('#phone-error')).toContainText('valid Bangladeshi mobile number');
  await expect(page.locator('#fullName')).toHaveValue('Guest Buyer');

  await page.fill('#phone', phone);
  await page.getByRole('button', { name: 'Place order' }).click();
  await page.waitForURL('**/checkout/success**');
  await expect(page.getByRole('heading', { name: 'Order placed' })).toBeVisible();
  const body = await page.locator('main').innerText();
  const orderNumber = body.match(/ZS-\d{8}-[A-Z0-9]+/)?.[0];
  expect(orderNumber).toBeTruthy();
  await expect(page.getByRole('link', { name: 'Track order' }).first()).toBeVisible();

  await page.goto(`/track?number=${orderNumber}&phone=01999999999`);
  await expect(page.locator('main [role="alert"]')).toContainText("couldn't find an order");
  await page.goto(`/track?number=${orderNumber}&phone=${phone}`);
  await expect(page.getByText('Out for delivery')).toBeVisible();
  await expect(page.getByText('Delivered')).toBeVisible();
});
