import { expect, test } from '@playwright/test';

test('garbage payment callback does not 500', async ({ request }) => {
  const response = await request.post('/api/payments/sslcommerz/callback?outcome=success', {
    form: { tran_id: 'nope', status: 'VALID' },
    maxRedirects: 0,
  });
  // Unsigned/invalid callbacks redirect back to checkout, never a server error.
  expect(response.status()).toBeLessThan(500);
  expect(response.status()).toBe(307);
});
