import { expect, test } from '@playwright/test';

test.describe.configure({ timeout: 90_000 });

test('advisor responds from the live catalog', async ({ request }) => {
  const response = await request.post('/api/gemini/advisor', {
    data: { action: 'general_advisor', query: 'headphones' },
  });
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.success).toBe(true);
  expect(typeof body.text).toBe('string');
  expect(body.text.length).toBeGreaterThan(0);
  // Seeded catalog has headphones; without a Gemini key this is the honest
  // DB-grounded fallback, with one it is model text — either way the
  // server-attached recommendations must be real catalog rows.
  expect(Array.isArray(body.recommendations)).toBe(true);
  if (!process.env.GEMINI_API_KEY) {
    expect(body.recommendations.length).toBeGreaterThan(0);
    for (const rec of body.recommendations) {
      expect(typeof rec.slug).toBe('string');
      expect(typeof rec.price).toBe('number');
    }
  }
});

test('advisor handles an unknown product slug gracefully', async ({ request }) => {
  const response = await request.post('/api/gemini/advisor', {
    data: { action: 'product_qa', query: 'battery life?', productSlug: 'no-such-product-xyz' },
  });
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.success).toBe(true);
  expect(body.recommendations).toEqual([]);
});
