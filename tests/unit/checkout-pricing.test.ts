import { describe, expect, it } from 'vitest';
import {
  couponDiscount,
  couponEligibility,
  deliveryCharge,
  orderTotals,
  type CouponLike,
} from '@/lib/checkout-pricing';

const coupon = (over: Partial<CouponLike> = {}): CouponLike => ({
  discountType: 'PERCENT',
  value: 10,
  minSubtotal: 0,
  maxUses: null,
  usedCount: 0,
  expiresAt: null,
  isActive: true,
  ...over,
});

describe('deliveryCharge', () => {
  it('charges ৳60 inside Dhaka and ৳120 outside', () => {
    expect(deliveryCharge('INSIDE_DHAKA')).toBe(6000);
    expect(deliveryCharge('OUTSIDE_DHAKA')).toBe(12000);
  });
});

describe('couponEligibility', () => {
  const now = new Date('2026-12-12T00:00:00Z');

  it('accepts an active coupon above the minimum', () => {
    expect(couponEligibility(coupon({ minSubtotal: 100000 }), 150000, now)).toBe(true);
  });

  it('rejects missing, inactive, expired, below-minimum, and exhausted coupons', () => {
    expect(couponEligibility(null, 150000, now)).toBe(false);
    expect(couponEligibility(coupon({ isActive: false }), 150000, now)).toBe(false);
    expect(couponEligibility(coupon({ expiresAt: new Date('2026-12-01T00:00:00Z') }), 150000, now)).toBe(false);
    expect(couponEligibility(coupon({ minSubtotal: 200000 }), 150000, now)).toBe(false);
    expect(couponEligibility(coupon({ maxUses: 2, usedCount: 2 }), 150000, now)).toBe(false);
  });
});

describe('couponDiscount', () => {
  it('computes percent (half-up) and fixed discounts', () => {
    expect(couponDiscount({ discountType: 'PERCENT', value: 10 }, 159990)).toBe(15999);
    expect(couponDiscount({ discountType: 'PERCENT', value: 15 }, 10001)).toBe(1500);
    expect(couponDiscount({ discountType: 'FIXED', value: 5000 }, 159990)).toBe(5000);
  });

  it('never exceeds the subtotal', () => {
    expect(couponDiscount({ discountType: 'FIXED', value: 999999 }, 5000)).toBe(5000);
    expect(couponDiscount({ discountType: 'PERCENT', value: 100 }, 5000)).toBe(5000);
  });
});

describe('orderTotals', () => {
  it('adds delivery after discount', () => {
    expect(orderTotals(159990, 15999, 'INSIDE_DHAKA')).toEqual({
      subtotal: 159990,
      discount: 15999,
      deliveryCharge: 6000,
      total: 149991,
    });
    expect(orderTotals(10000, 0, 'OUTSIDE_DHAKA').total).toBe(22000);
  });
});
