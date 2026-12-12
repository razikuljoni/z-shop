'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { createProduct, deleteVariant, updateProduct, upsertVariant, type ProductInput, type VariantInput } from '@/lib/admin-products';
import { createCoupon, deleteCoupon, setCouponActive, type CouponInput } from '@/lib/admin-coupons';
import { cleanCode, parseList, parseNonNegativeInt, parsePercent, parseTakaToPaisa } from '@/lib/admin-product-input';
import type { DiscountType, ProductStatus } from '../../../prisma/generated/client';

function text(formData: FormData, key: string, max = 5000): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function productInput(formData: FormData): ProductInput | null {
  const basePrice = parseTakaToPaisa(text(formData, 'basePrice', 30));
  const compareRaw = text(formData, 'compareAtPrice', 30);
  const compareAtPrice = compareRaw ? parseTakaToPaisa(compareRaw) : null;
  const statusRaw = text(formData, 'status', 20);
  if (basePrice === null || (compareRaw && compareAtPrice === null)) return null;
  if (statusRaw !== 'ACTIVE' && statusRaw !== 'DRAFT') return null;
  const status: ProductStatus = statusRaw;
  return {
    title: text(formData, 'title', 200),
    brand: text(formData, 'brand', 120) || null,
    description: text(formData, 'description'),
    categoryId: text(formData, 'categoryId', 64),
    basePrice,
    compareAtPrice,
    status,
    images: parseList(text(formData, 'images')),
    features: parseList(text(formData, 'features')),
  };
}

function variantInput(formData: FormData): VariantInput | null {
  const deltaRaw = text(formData, 'priceDelta', 30);
  const priceDelta = deltaRaw ? parseTakaToPaisa(deltaRaw) : 0;
  const stock = parseNonNegativeInt(text(formData, 'stock', 20));
  if (priceDelta === null || stock === null) return null;
  return {
    name: text(formData, 'name', 120),
    sku: text(formData, 'sku', 64).toUpperCase(),
    priceDelta,
    stock,
  };
}

function failTo(path: string, reason: string): never {
  redirect(`${path}?error=${encodeURIComponent(reason)}`);
}

export async function createProductAction(formData: FormData) {
  await requireAdmin();
  const product = productInput(formData);
  const variant = variantInput(formData);
  if (!product || !variant) failTo('/admin/products/new', 'invalid-input');

  const result = await createProduct(product, variant);
  if (!result.ok) failTo('/admin/products/new', result.reason);

  revalidatePath('/', 'layout');
  revalidatePath('/admin');
  redirect('/admin');
}

export async function updateProductAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, 'productId', 64);
  if (!id) failTo('/admin', 'not-found');
  const product = productInput(formData);
  if (!product) failTo(`/admin/products/${id}/edit`, 'invalid-input');

  const result = await updateProduct(id, product);
  if (!result.ok) failTo(`/admin/products/${id}/edit`, result.reason);

  revalidatePath('/', 'layout');
  revalidatePath('/admin');
  redirect('/admin');
}

export async function saveVariantAction(formData: FormData) {
  await requireAdmin();
  const productId = text(formData, 'productId', 64);
  const variantId = text(formData, 'variantId', 64) || undefined;
  const variant = variantInput(formData);
  if (!productId || !variant) failTo('/admin', 'invalid-input');

  const result = await upsertVariant(productId, variant, variantId);
  if (!result.ok) failTo(`/admin/products/${productId}/edit`, result.reason);

  revalidatePath('/admin');
  redirect(`/admin/products/${productId}/edit`);
}

export async function deleteVariantAction(formData: FormData) {
  await requireAdmin();
  const productId = text(formData, 'productId', 64);
  const variantId = text(formData, 'variantId', 64);
  if (!productId || !variantId) failTo('/admin', 'not-found');

  const result = await deleteVariant(productId, variantId);
  if (!result.ok) failTo(`/admin/products/${productId}/edit`, result.reason);

  revalidatePath('/admin');
  redirect(`/admin/products/${productId}/edit`);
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
  const expiresAt = expiresRaw ? new Date(expiresRaw) : null;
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
  await requireAdmin();
  const input = couponInput(formData);
  if (!input) failTo('/admin', 'invalid-input');

  const result = await createCoupon(input);
  if (!result.ok) failTo('/admin', result.reason === 'sku-taken' ? 'coupon-code-taken' : result.reason);

  revalidatePath('/admin');
  redirect('/admin');
}

export async function toggleCouponAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, 'couponId', 64);
  const isActive = text(formData, 'isActive', 10) === 'true';
  if (!id) failTo('/admin', 'not-found');

  const result = await setCouponActive(id, isActive);
  if (!result.ok) failTo('/admin', result.reason);

  revalidatePath('/admin');
  redirect('/admin');
}

export async function deleteCouponAction(formData: FormData) {
  await requireAdmin();
  const id = text(formData, 'couponId', 64);
  if (!id) failTo('/admin', 'not-found');

  const result = await deleteCoupon(id);
  if (!result.ok) failTo('/admin', result.reason);

  revalidatePath('/admin');
  redirect('/admin');
}
