'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { archiveProduct, createProduct, deleteVariant, updateProduct, upsertVariant, type ProductInput, type VariantInput } from '@/lib/admin-products';
import { parseList, parseNonNegativeInt, parseTakaToPaisa } from '@/lib/admin-product-input';
import { writeAudit } from '@/lib/audit';
import type { ProductStatus } from '../../../prisma/generated/client';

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
  const user = await requirePermission('products:manage');
  const product = productInput(formData);
  const variant = variantInput(formData);
  if (!product || !variant) failTo('/admin/products/new', 'invalid-input');

  const result = await createProduct(product, variant);
  if (!result.ok) failTo('/admin/products/new', result.reason);
  await writeAudit(user, 'product.create', 'Product', result.value.id, { title: product.title });
  revalidatePath('/', 'layout');
  redirect('/admin/products');
}

export async function updateProductAction(formData: FormData) {
  const user = await requirePermission('products:manage');
  const id = text(formData, 'productId', 64);
  if (!id) failTo('/admin/products', 'not-found');
  const product = productInput(formData);
  if (!product) failTo(`/admin/products/${id}/edit`, 'invalid-input');

  const result = await updateProduct(id, product);
  if (!result.ok) failTo(`/admin/products/${id}/edit`, result.reason);
  await writeAudit(user, 'product.update', 'Product', id, { title: product.title });
  revalidatePath('/', 'layout');
  redirect('/admin/products');
}

export async function saveVariantAction(formData: FormData) {
  const user = await requirePermission('products:manage');
  const productId = text(formData, 'productId', 64);
  const variantId = text(formData, 'variantId', 64) || undefined;
  const variant = variantInput(formData);
  if (!productId || !variant) failTo('/admin/products', 'invalid-input');

  const result = await upsertVariant(productId, variant, variantId);
  if (!result.ok) failTo(`/admin/products/${productId}/edit`, result.reason);
  await writeAudit(user, variantId ? 'variant.update' : 'variant.create', 'Product', productId, {
    variantId: result.value.id,
    sku: variant.sku,
  });
  revalidatePath('/', 'layout');
  redirect(`/admin/products/${productId}/edit`);
}

export async function deleteVariantAction(formData: FormData) {
  const user = await requirePermission('products:manage');
  const productId = text(formData, 'productId', 64);
  const variantId = text(formData, 'variantId', 64);
  if (!productId || !variantId) failTo('/admin/products', 'not-found');

  const result = await deleteVariant(productId, variantId);
  if (!result.ok) failTo(`/admin/products/${productId}/edit`, result.reason);
  await writeAudit(user, 'variant.delete', 'Product', productId, { variantId });
  revalidatePath('/', 'layout');
  redirect(`/admin/products/${productId}/edit`);
}

export async function archiveProductAction(formData: FormData) {
  const user = await requirePermission('products:manage');
  const productId = text(formData, 'productId', 64);
  const archive = text(formData, 'archive', 10) !== 'false';
  if (!productId) failTo('/admin/products', 'not-found');
  const result = await archiveProduct(productId, archive);
  if (!result.ok) failTo('/admin/products', result.reason);
  await writeAudit(user, archive ? 'product.archive' : 'product.restore', 'Product', productId);
  revalidatePath('/', 'layout');
  redirect('/admin/products');
}
