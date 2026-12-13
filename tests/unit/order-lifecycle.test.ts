import { describe, expect, it } from 'vitest';
import { canTransition, nextStatuses, paymentStatusFor } from '@/lib/order-lifecycle';

describe('order lifecycle', () => {
  it('walks pending -> confirmed -> shipped -> delivered', () => {
    expect(canTransition('PENDING_CONFIRMATION', 'CONFIRMED')).toBe(true);
    expect(canTransition('CONFIRMED', 'SHIPPED')).toBe(true);
    expect(canTransition('SHIPPED', 'DELIVERED')).toBe(true);
  });

  it('allows cancel only before shipment', () => {
    expect(canTransition('PENDING_CONFIRMATION', 'CANCELLED')).toBe(true);
    expect(canTransition('CONFIRMED', 'CANCELLED')).toBe(true);
    expect(canTransition('SHIPPED', 'CANCELLED')).toBe(false);
  });

  it('rejects skipping, going backwards, self-transitions, and terminal moves', () => {
    expect(canTransition('PENDING_CONFIRMATION', 'SHIPPED')).toBe(false);
    expect(canTransition('PENDING_CONFIRMATION', 'DELIVERED')).toBe(false);
    expect(canTransition('CONFIRMED', 'PENDING_CONFIRMATION')).toBe(false);
    expect(canTransition('CONFIRMED', 'CONFIRMED')).toBe(false);
    expect(canTransition('DELIVERED', 'CANCELLED')).toBe(false);
    expect(canTransition('CANCELLED', 'CONFIRMED')).toBe(false);
    expect(canTransition('RETURNED', 'CONFIRMED')).toBe(false);
  });

  it('exposes next statuses', () => {
    expect(nextStatuses('PENDING_CONFIRMATION')).toEqual(['CONFIRMED', 'CANCELLED']);
    expect(nextStatuses('SHIPPED')).toEqual(['DELIVERED']);
    expect(nextStatuses('DELIVERED')).toEqual([]);
  });
});

describe('paymentStatusFor', () => {
  it('marks COD paid only on delivery', () => {
    expect(paymentStatusFor('DELIVERED', 'COD', 'UNPAID')).toBe('PAID');
    expect(paymentStatusFor('CONFIRMED', 'COD', 'UNPAID')).toBe('UNPAID');
    expect(paymentStatusFor('CANCELLED', 'COD', 'UNPAID')).toBe('UNPAID');
  });

  it('leaves non-COD payment status unchanged', () => {
    expect(paymentStatusFor('DELIVERED', 'SSLCOMMERZ', 'PENDING')).toBe('PENDING');
  });
});
