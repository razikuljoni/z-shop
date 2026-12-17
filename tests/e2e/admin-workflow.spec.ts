import { expect, test } from '@playwright/test';

test('admin surfaces fail closed with a real 404 for signed-out visitors', async ({ request }) => {
  for (const path of ['/admin', '/admin/orders', '/admin/products', '/admin/settings', '/admin/returns']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(404);
  }
});

test('admin invoice endpoint requires an admin session', async ({ request }) => {
  const response = await request.get('/admin/orders/test-id/invoice', { maxRedirects: 0 });
  expect(response.status()).toBe(404);
});
