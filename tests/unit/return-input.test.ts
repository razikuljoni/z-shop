import { describe, expect, it } from 'vitest';
import { validateReturnReason } from '@/lib/return-input';
import { canRequestReturn, paymentStatusOnReturn } from '@/lib/order-lifecycle';

describe('validateReturnReason', () => {
  it('trims and accepts a normal reason', () => {
    expect(validateReturnReason('  Item arrived damaged  ')).toEqual({ ok: true, value: 'Item arrived damaged' });
  });
  it('rejects empty, short, overlong, and non-string reasons', () => {
    for (const bad of ['', '  ', 'ab', 'x'.repeat(501), 42, undefined, null]) {
      expect(validateReturnReason(bad)).toEqual({ ok: false, reason: 'invalid-reason' });
    }
  });
});

describe('return eligibility helpers', () => {
  it('only delivered orders can be returned', () => {
    expect(canRequestReturn('DELIVERED')).toBe(true);
    for (const s of ['PENDING_CONFIRMATION', 'CONFIRMED', 'SHIPPED', 'CANCELLED', 'RETURNED'] as const) {
      expect(canRequestReturn(s)).toBe(false);
    }
  });
  it('refunds collected payments of any method', () => {
    expect(paymentStatusOnReturn('COD', 'PAID')).toBe('REFUNDED');
    expect(paymentStatusOnReturn('COD', 'UNPAID')).toBe('UNPAID');
    expect(paymentStatusOnReturn('SSLCOMMERZ', 'PAID')).toBe('REFUNDED');
  });
});
