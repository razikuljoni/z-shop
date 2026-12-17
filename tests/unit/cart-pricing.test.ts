import { describe, expect, it } from 'vitest';
import { cartSubtotal, clampQuantity, combinedQuantity, unitPrice } from '@/lib/cart-pricing';

describe('unitPrice', () => {
  it('adds the variant delta to the base price in integer paisa', () => {
    expect(unitPrice(120000, 0)).toBe(120000);
    expect(unitPrice(120000, 5000)).toBe(125000);
  });

  it('rejects negative or fractional prices', () => {
    expect(() => unitPrice(-1, 0)).toThrow();
    expect(() => unitPrice(100.5, 0)).toThrow();
  });
});

describe('clampQuantity', () => {
  it('keeps a valid request', () => {
    expect(clampQuantity(3, 5)).toBe(3);
  });

  it('clamps to live stock', () => {
    expect(clampQuantity(50, 5)).toBe(5);
    expect(clampQuantity(2, 1)).toBe(1);
  });

  it('caps a line at the per-line maximum even with deep stock', () => {
    expect(clampQuantity(99, 500)).toBe(10);
  });

  it('returns zero when nothing can be bought', () => {
    expect(clampQuantity(1, 0)).toBe(0);
    expect(clampQuantity(0, 5)).toBe(0);
    expect(clampQuantity(-4, 5)).toBe(0);
    expect(clampQuantity(2.7, 5)).toBe(2);
    expect(clampQuantity(Number.NaN, 5)).toBe(0);
  });
});

describe('cartSubtotal', () => {
  it('sums server-priced lines in paisa', () => {
    expect(
      cartSubtotal([
        { unitPrice: 120000, quantity: 2 },
        { unitPrice: 4599, quantity: 1 },
      ]),
    ).toBe(244599);
  });

  it('is zero for an empty cart', () => {
    expect(cartSubtotal([])).toBe(0);
  });

  it('sums quantities on merge and caps at stock and the line limit', () => {
    expect(combinedQuantity(2, 3, 10)).toBe(5);
    expect(combinedQuantity(8, 5, 20)).toBe(10);
    expect(combinedQuantity(3, 4, 6)).toBe(6);
    expect(combinedQuantity(0, 4, 0)).toBe(0);
  });
});
