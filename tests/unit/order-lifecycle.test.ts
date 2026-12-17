import { describe, expect, it } from 'vitest';
import { canTransition, nextStatuses, paymentStatusFor, paymentStatusOnReturn } from '@/lib/order-lifecycle';

describe('order lifecycle', () => {
  it('walks the fulfilment flow pending -> confirmed -> packed -> shipped -> out_for_delivery -> delivered', () => {
    expect(canTransition('PENDING_CONFIRMATION', 'CONFIRMED')).toBe(true);
    expect(canTransition('CONFIRMED', 'PACKED')).toBe(true);
    expect(canTransition('PACKED', 'SHIPPED')).toBe(true);
    expect(canTransition('SHIPPED', 'OUT_FOR_DELIVERY')).toBe(true);
    expect(canTransition('OUT_FOR_DELIVERY', 'DELIVERED')).toBe(true);
  });

  it('allows cancel only before shipment', () => {
    expect(canTransition('PENDING_CONFIRMATION', 'CANCELLED')).toBe(true);
    expect(canTransition('CONFIRMED', 'CANCELLED')).toBe(true);
    expect(canTransition('PACKED', 'CANCELLED')).toBe(true);
    expect(canTransition('SHIPPED', 'CANCELLED')).toBe(false);
    expect(canTransition('OUT_FOR_DELIVERY', 'CANCELLED')).toBe(false);
  });

  it('handles delivery failures and return-to-store', () => {
    expect(canTransition('SHIPPED', 'DELIVERY_FAILED')).toBe(true);
    expect(canTransition('OUT_FOR_DELIVERY', 'DELIVERY_FAILED')).toBe(true);
    expect(canTransition('DELIVERY_FAILED', 'OUT_FOR_DELIVERY')).toBe(true);
    expect(canTransition('DELIVERY_FAILED', 'RETURNED_TO_STORE')).toBe(true);
    expect(nextStatuses('RETURNED_TO_STORE')).toEqual([]);
  });

  it('rejects skipping, going backwards, self-transitions, and terminal moves', () => {
    expect(canTransition('PENDING_CONFIRMATION', 'SHIPPED')).toBe(false);
    expect(canTransition('PENDING_CONFIRMATION', 'DELIVERED')).toBe(false);
    expect(canTransition('CONFIRMED', 'PENDING_CONFIRMATION')).toBe(false);
    expect(canTransition('CONFIRMED', 'DELIVERED')).toBe(false);
    expect(canTransition('SHIPPED', 'DELIVERED')).toBe(false);
    expect(canTransition('CONFIRMED', 'CONFIRMED')).toBe(false);
    expect(canTransition('DELIVERED', 'CANCELLED')).toBe(false);
    expect(canTransition('CANCELLED', 'CONFIRMED')).toBe(false);
    expect(canTransition('RETURNED', 'DELIVERED')).toBe(false);
  });

  it('exposes next statuses', () => {
    expect(nextStatuses('PENDING_CONFIRMATION')).toEqual(['CONFIRMED', 'CANCELLED']);
    expect(nextStatuses('SHIPPED')).toEqual(['OUT_FOR_DELIVERY', 'DELIVERY_FAILED']);
    expect(nextStatuses('DELIVERED')).toEqual([]);
  });

  it('marks COD paid only on delivery and refunds collected payments on return', () => {
    expect(paymentStatusFor('DELIVERED', 'COD', 'UNPAID')).toBe('PAID');
    expect(paymentStatusFor('DELIVERED', 'SSLCOMMERZ', 'PENDING')).toBe('PENDING');
    expect(paymentStatusFor('SHIPPED', 'COD', 'UNPAID')).toBe('UNPAID');
    expect(paymentStatusOnReturn('COD', 'PAID')).toBe('REFUNDED');
    expect(paymentStatusOnReturn('COD', 'UNPAID')).toBe('UNPAID');
  });
});
