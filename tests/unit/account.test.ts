import { describe, expect, it } from 'vitest';
import { validateAddressInput } from '@/lib/address-input';
import { buildInvoiceHtml, type InvoiceOrder } from '@/lib/invoice';

describe('validateAddressInput', () => {
  it('normalizes phone and derives the delivery zone from the district', () => {
    const result = validateAddressInput({
      recipient: '  Ayesha Rahman ',
      phone: '+880 1712-345678',
      line1: 'House 12, Road 4',
      city: 'Chattogram',
      area: 'Agrabad',
    });
    expect(result).toEqual({
      ok: true,
      value: {
        label: null,
        recipient: 'Ayesha Rahman',
        phone: '01712345678',
        line1: 'House 12, Road 4',
        line2: null,
        city: 'Chattogram',
        area: 'Agrabad',
        postalCode: null,
        zone: 'OUTSIDE_DHAKA',
      },
    });
  });

  it('rejects invalid phone and district', () => {
    expect(validateAddressInput({ recipient: 'A', phone: '123', line1: 'Road 1', city: 'Dhaka' }).ok).toBe(false);
    expect(validateAddressInput({ recipient: 'A', phone: '01712345678', line1: 'Road 1', city: 'Atlantis' }).ok).toBe(false);
  });
});

describe('buildInvoiceHtml', () => {
  const order: InvoiceOrder = {
    orderNumber: 'ZS-20261217-ABC123',
    createdAt: new Date('2026-12-17T10:00:00.000Z'),
    status: 'DELIVERED',
    paymentMethod: 'COD',
    paymentStatus: 'PAID',
    shippingName: 'Ayesha <script>alert(1)</script>',
    shippingPhone: '01712345678',
    shippingAddress: 'House 12, Road 4',
    shippingCity: 'Dhaka',
    shippingZone: 'INSIDE_DHAKA',
    subtotal: 200000,
    discount: 10000,
    deliveryCharge: 6000,
    total: 196000,
    couponCode: 'ZSHOP10',
    items: [
      { title: 'Wireless <Headphones>', variantName: 'Black', sku: 'SKU-1', quantity: 2, unitPrice: 100000, lineTotal: 200000 },
    ],
  };

  it('renders escaped invoice fields and paisa-formatted totals', () => {
    const html = buildInvoiceHtml(order);
    expect(html).toContain('ZS-20261217-ABC123');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).not.toContain('Wireless <Headphones>');
    expect(html).toContain('৳2,000.00');
    expect(html).toContain('৳1,960.00');
    expect(html).toContain('ZSHOP10');
    expect(html).toContain('Delivered');
  });
});
