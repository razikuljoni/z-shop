import { prisma } from './prisma';
import type { DiscountType } from '../prisma/generated/client';
import type { AdminResult } from './admin-products';

export interface CouponInput {
  code: string;
  description: string | null;
  discountType: DiscountType;
  /** PERCENT: 1-100. FIXED: paisa. */
  value: number;
  minSubtotal: number;
  maxUses: number | null;
  expiresAt: Date | null;
}

function validCoupon(input: CouponInput): boolean {
  if (!/^[A-Z0-9_-]{3,40}$/.test(input.code)) return false;
  if (input.discountType === 'PERCENT') {
    if (!Number.isInteger(input.value) || input.value < 1 || input.value > 100) return false;
  } else if (input.value <= 0) {
    return false;
  }
  return input.minSubtotal >= 0;
}

export async function createCoupon(input: CouponInput): Promise<AdminResult<{ id: string; code: string }>> {
  if (!validCoupon(input)) return { ok: false, reason: 'invalid-input' };
  const existing = await prisma.coupon.findUnique({ where: { code: input.code }, select: { id: true } });
  if (existing) return { ok: false, reason: 'sku-taken' };

  const coupon = await prisma.coupon.create({
    data: { ...input, isActive: true },
    select: { id: true, code: true },
  });
  return { ok: true, value: coupon };
}

/** Update coupon rules while keeping code unique. Past orders keep their couponCode snapshot. */
export async function updateCoupon(id: string, input: CouponInput): Promise<AdminResult<{ id: string }>> {
  if (!validCoupon(input)) return { ok: false, reason: 'invalid-input' };
  const existing = await prisma.coupon.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return { ok: false, reason: 'not-found' };
  const duplicate = await prisma.coupon.findFirst({ where: { code: input.code, id: { not: id } }, select: { id: true } });
  if (duplicate) return { ok: false, reason: 'sku-taken' };
  await prisma.coupon.update({
    where: { id },
    data: {
      code: input.code,
      description: input.description,
      discountType: input.discountType,
      value: input.value,
      minSubtotal: input.minSubtotal,
      maxUses: input.maxUses,
      expiresAt: input.expiresAt,
    },
  });
  return { ok: true, value: { id } };
}

export async function setCouponActive(id: string, isActive: boolean): Promise<AdminResult<{ id: string }>> {
  const updated = await prisma.coupon.updateMany({ where: { id }, data: { isActive } });
  if (updated.count !== 1) return { ok: false, reason: 'not-found' };
  return { ok: true, value: { id } };
}

/** Orders keep their coupon snapshot (couponId set null by FK), so deletion is safe. */
export async function deleteCoupon(id: string): Promise<AdminResult<{ id: string }>> {
  const deleted = await prisma.coupon.deleteMany({ where: { id } });
  if (deleted.count !== 1) return { ok: false, reason: 'not-found' };
  return { ok: true, value: { id } };
}
