import { describe, expect, it } from 'vitest';
import {
  assertPaisa,
  formatBdt,
  formatPrice,
  lineTotal,
  percentOf,
  sumPaisa,
  toPaisa,
} from '@/lib/money';

describe('money helpers', () => {
  it('converts taka to paisa without float drift', () => {
    expect(toPaisa(19.99)).toBe(1999);
    expect(toPaisa(0.1 + 0.2)).toBe(30);
    expect(toPaisa(0)).toBe(0);
  });

  it('rejects negative or fractional paisa', () => {
    expect(() => assertPaisa(-1)).toThrow();
    expect(() => assertPaisa(1.5)).toThrow();
  });

  it('formats paisa as BDT with two decimals', () => {
    expect(formatBdt(0)).toBe('৳0.00');
    expect(formatBdt(5)).toBe('৳0.05');
    expect(formatBdt(123456)).toBe('৳1,234.56');
    expect(formatPrice(125000)).toBe('৳1,250');
    expect(formatPrice(123456)).toBe('৳1,234.56');
  });

  it('rounds percentages half-up to whole paisa', () => {
    expect(percentOf(1000, 10)).toBe(100);
    expect(percentOf(999, 10)).toBe(100);
    expect(percentOf(1999, 7.5)).toBe(150);
    expect(() => percentOf(1000, 101)).toThrow();
  });

  it('computes line totals and sums', () => {
    expect(lineTotal(1999, 3)).toBe(5997);
    expect(sumPaisa([1999, 1, 0])).toBe(2000);
    expect(() => lineTotal(1999, 1.5)).toThrow();
  });
});
