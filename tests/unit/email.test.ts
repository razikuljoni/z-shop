import { describe, expect, it, vi, afterEach } from 'vitest';
import { buildAdminNewOrderEmail, buildOrderPlacedEmail, buildOrderStatusEmail, emailConfigured, escapeHtml, type OrderEmailData } from '@/lib/email';

const order: OrderEmailData = {
  orderNumber: 'ZS-20261212-ABC123',
  total: 149991,
  discount: 15999,
  deliveryCharge: 6000,
  subtotal: 159990,
  items: [{ title: 'Wireless <Headphones> & Co', variantName: 'Black "Pro"', quantity: 2, lineTotal: 319980 }],
  shippingName: 'Ayesha <script>alert(1)</script>',
  shippingCity: 'Dhaka',
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('emailConfigured', () => {
  it('requires both the Resend key and a from address', () => {
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubEnv('EMAIL_FROM', '');
    vi.stubEnv('RESEND_FROM', '');
    expect(emailConfigured()).toBe(false);

    vi.stubEnv('RESEND_API_KEY', 're_test');
    expect(emailConfigured()).toBe(false);

    vi.stubEnv('EMAIL_FROM', 'Z Shop <orders@example.com>');
    expect(emailConfigured()).toBe(true);

    vi.stubEnv('EMAIL_FROM', '');
    vi.stubEnv('RESEND_FROM', 'orders@example.com');
    expect(emailConfigured()).toBe(true);
  });
});

describe('escapeHtml', () => {
  it('escapes markup-significant characters', () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  });
});

describe('buildOrderPlacedEmail', () => {
  it('escapes user data in HTML but keeps plain text readable', () => {
    const email = buildOrderPlacedEmail(order);
    expect(email.subject).toContain('ZS-20261212-ABC123');
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).not.toContain('Wireless <Headphones>');
    expect(email.text).toContain('Wireless <Headphones> & Co');
    expect(email.text).toContain('Total: ৳1,499.91');
    expect(email.text).toContain('Discount: -৳159.99');
    expect(email.text).toContain('cash on delivery');
  });
});

describe('buildOrderStatusEmail', () => {
  it('includes the status label in subject and body', () => {
    const email = buildOrderStatusEmail({ ...order, statusLabel: 'Shipped' });
    expect(email.subject).toContain('Shipped');
    expect(email.text).toContain('now: Shipped');
  });
});

describe('buildAdminNewOrderEmail', () => {
  it('summarises the new order for staff and escapes user data', () => {
    const email = buildAdminNewOrderEmail({ ...order, paymentNote: 'Cash on delivery · 01712345678 · House 1' });
    expect(email.subject).toContain('New order ZS-20261212-ABC123');
    expect(email.subject).toContain('৳1,499.91');
    expect(email.html).not.toContain('<script>');
    expect(email.text).toContain('Cash on delivery · 01712345678 · House 1');
    expect(email.text).toContain('Total: ৳1,499.91');
  });
});
