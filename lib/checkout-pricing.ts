import { assertPaisa, percentOf, toPaisa } from './money';
import type { DeliveryZone, DiscountType } from '../prisma/generated/client';

/**
 * Flat delivery tariffs by zone (business constants — change here only).
 * Inside Dhaka ৳60, outside Dhaka ৳120.
 */
export const DELIVERY_CHARGE_PAISA: Record<DeliveryZone, number> = {
  INSIDE_DHAKA: toPaisa(60),
  OUTSIDE_DHAKA: toPaisa(120),
};

export function deliveryCharge(zone: DeliveryZone, fees: Record<DeliveryZone, number> = DELIVERY_CHARGE_PAISA): number {
  return fees[zone];
}

export interface CouponLike {
  discountType: DiscountType;
  /** PERCENT: 0–100. FIXED: paisa. */
  value: number;
  minSubtotal: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
}

/** Pure eligibility check; `now` is injectable for tests. */
export function couponEligibility(
  coupon: CouponLike | null | undefined,
  subtotalPaisa: number,
  now: Date = new Date(),
): boolean {
  assertPaisa(subtotalPaisa);
  if (!coupon || !coupon.isActive) return false;
  if (coupon.expiresAt && coupon.expiresAt.getTime() <= now.getTime()) return false;
  if (subtotalPaisa < coupon.minSubtotal) return false;
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return false;
  return true;
}

/** Discount in paisa, never exceeding the subtotal. Caller checks eligibility first. */
export function couponDiscount(coupon: Pick<CouponLike, 'discountType' | 'value'>, subtotalPaisa: number): number {
  assertPaisa(subtotalPaisa);
  const raw = coupon.discountType === 'PERCENT' ? percentOf(subtotalPaisa, coupon.value) : coupon.value;
  return Math.min(assertPaisa(raw), subtotalPaisa);
}

export interface OrderTotals {
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  total: number;
}

export function orderTotals(
  subtotalPaisa: number,
  discountPaisa: number,
  zone: DeliveryZone,
  fees: Record<DeliveryZone, number> = DELIVERY_CHARGE_PAISA,
): OrderTotals {
  const subtotal = assertPaisa(subtotalPaisa);
  const discount = Math.min(assertPaisa(discountPaisa), subtotal);
  const delivery = deliveryCharge(zone, fees);
  return { subtotal, discount, deliveryCharge: delivery, total: subtotal - discount + delivery };
}
