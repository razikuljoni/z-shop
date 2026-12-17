'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { createCoupon, deleteCoupon, setCouponActive, updateCoupon, type CouponInput } from '@/lib/admin-coupons';
import { cleanCode, parseNonNegativeInt, parsePercent, parseTakaToPaisa } from '@/lib/admin-product-input';
import { writeAudit } from '@/lib/audit';
import type { DiscountType } from '../../../prisma/generated/client';

function text(formData: FormData, key: string, max = 500): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function couponInput(formData: FormData): CouponInput | null {
  const discountTypeRaw = text(formData, 'discountType', 20);
  if (discountTypeRaw !== 'PERCENT' && discountTypeRaw !== 'FIXED') return null;
  const discountType: DiscountType = discountTypeRaw;

  const value =
    discountType === 'PERCENT' ? parsePercent(text(formData, 'value', 30)) : parseTakaToPaisa(text(formData, 'value', 30));
  const minSubtotal = parseTakaToPaisa(text(formData, 'minSubtotal', 30)) ?? 0;
  const maxUsesRaw = text(formData, 'maxUses', 20);
  const maxUses = maxUsesRaw ? parseNonNegativeInt(maxUsesRaw) : null;
  if (value === null || (maxUsesRaw && maxUses === null)) return null;

  const expiresRaw = text(formData, 'expiresAt', 30);
  const expiresAt = expiresRaw ? new Date(`${expiresRaw}T23:59:59.999`) : null;
  if (expiresRaw && (expiresAt === null || Number.isNaN(expiresAt.getTime()))) return null;

  return {
    code: cleanCode(text(formData, 'code', 40)),
    description: text(formData, 'description', 200) || null,
    discountType,
    value,
    minSubtotal,
    maxUses,
    expiresAt,
  };
}

export async function createCouponAction(formData: FormData) {
  const user = await requirePermission('coupons:manage');
  const input = couponInput(formData);
  if (!input) redirect('/admin/coupons?error=invalid-input');
  const result = await createCoupon(input);
  if (!result.ok) redirect(`/admin/coupons?error=${encodeURIComponent(result.reason === 'sku-taken' ? 'coupon-code-taken' : result.reason)}`);
  await writeAudit(user, 'coupon.create', 'Coupon', result.value.id, { code: input.code });
  revalidatePath('/admin/coupons');
  redirect('/admin/coupons?notice=created');
}

export async function updateCouponAction(formData: FormData) {
  const user = await requirePermission('coupons:manage');
  const id = text(formData, 'couponId', 64);
  if (!id) redirect('/admin/coupons?error=not-found');
  const input = couponInput(formData);
  if (!input) redirect(`/admin/coupons/${id}/edit?error=invalid-input`);
  const result = await updateCoupon(id, input);
  if (!result.ok) redirect(`/admin/coupons/${id}/edit?error=${encodeURIComponent(result.reason === 'sku-taken' ? 'coupon-code-taken' : result.reason)}`);
  await writeAudit(user, 'coupon.update', 'Coupon', id, { code: input.code });
  revalidatePath('/admin/coupons');
  redirect('/admin/coupons?notice=updated');
}

export async function toggleCouponAction(formData: FormData) {
  const user = await requirePermission('coupons:manage');
  const id = text(formData, 'couponId', 64);
  const isActive = text(formData, 'isActive', 10) === 'true';
  if (!id) redirect('/admin/coupons?error=not-found');
  const result = await setCouponActive(id, isActive);
  if (!result.ok) redirect('/admin/coupons?error=not-found');
  await writeAudit(user, isActive ? 'coupon.activate' : 'coupon.deactivate', 'Coupon', id);
  revalidatePath('/admin/coupons');
  redirect('/admin/coupons?notice=updated');
}

export async function deleteCouponAction(formData: FormData) {
  const user = await requirePermission('coupons:manage');
  const id = text(formData, 'couponId', 64);
  if (!id) redirect('/admin/coupons?error=not-found');
  const result = await deleteCoupon(id);
  if (!result.ok) redirect('/admin/coupons?error=not-found');
  await writeAudit(user, 'coupon.delete', 'Coupon', id);
  revalidatePath('/admin/coupons');
  redirect('/admin/coupons?notice=deleted');
}
