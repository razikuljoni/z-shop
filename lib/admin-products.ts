import { prisma } from './prisma';
import { slugify } from './slug';
import { validImageUrls } from './media';

export interface ProductInput {
  title: string;
  brand: string | null;
  description: string;
  categoryId: string;
  basePrice: number;
  compareAtPrice: number | null;
  status: 'ACTIVE' | 'DRAFT';
  images: string[];
  features: string[];
}

export interface VariantInput {
  name: string;
  sku: string;
  priceDelta: number;
  stock: number;
}

export type AdminResult<T> = { ok: true; value: T } | { ok: false; reason: 'invalid-input' | 'slug-taken' | 'sku-taken' | 'category-not-found' | 'not-found' };

async function uniqueSlug(title: string): Promise<string> {
  const base = slugify(title) || 'product';
  let candidate = base;
  for (let n = 2; ; n += 1) {
    const taken = await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
  }
}

function validProduct(input: ProductInput): boolean {
  if (validImageUrls(input.images) === null) return false;
  return (
    input.title.length >= 3 &&
    input.title.length <= 200 &&
    input.description.length >= 1 &&
    input.description.length <= 5000 &&
    input.basePrice > 0 &&
    (input.compareAtPrice === null || input.compareAtPrice >= input.basePrice) &&
    input.images.length <= 20
  );
}

function validVariant(input: VariantInput): boolean {
  return (
    input.name.length >= 1 &&
    input.name.length <= 120 &&
    input.sku.length >= 1 &&
    input.sku.length <= 64 &&
    input.priceDelta >= 0 &&
    Number.isInteger(input.stock) &&
    input.stock >= 0
  );
}

export async function createProduct(input: ProductInput, variant: VariantInput): Promise<AdminResult<{ id: string; slug: string }>> {
  if (!validProduct(input) || !validVariant(variant)) return { ok: false, reason: 'invalid-input' };
  const category = await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
  if (!category) return { ok: false, reason: 'category-not-found' };
  const skuTaken = await prisma.variant.findUnique({ where: { sku: variant.sku }, select: { id: true } });
  if (skuTaken) return { ok: false, reason: 'sku-taken' };

  const slug = await uniqueSlug(input.title);
  const product = await prisma.product.create({
    data: {
      slug,
      title: input.title,
      brand: input.brand,
      description: input.description,
      categoryId: input.categoryId,
      basePrice: input.basePrice,
      compareAtPrice: input.compareAtPrice,
      status: input.status,
      images: input.images,
      features: input.features,
      variants: { create: { name: variant.name, sku: variant.sku, priceDelta: variant.priceDelta, stock: variant.stock } },
    },
    select: { id: true, slug: true },
  });
  return { ok: true, value: product };
}

/** Update product fields. Slug deliberately does not change, so existing URLs/links stay valid. */
export async function updateProduct(id: string, input: ProductInput): Promise<AdminResult<{ id: string }>> {
  if (!validProduct(input)) return { ok: false, reason: 'invalid-input' };
  const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return { ok: false, reason: 'not-found' };
  const category = await prisma.category.findUnique({ where: { id: input.categoryId }, select: { id: true } });
  if (!category) return { ok: false, reason: 'category-not-found' };

  const updated = await prisma.product.update({
    where: { id },
    data: {
      title: input.title,
      brand: input.brand,
      description: input.description,
      categoryId: input.categoryId,
      basePrice: input.basePrice,
      compareAtPrice: input.compareAtPrice,
      status: input.status,
      images: input.images,
      features: input.features,
    },
    select: { id: true },
  });
  return { ok: true, value: updated };
}

export async function upsertVariant(productId: string, input: VariantInput, variantId?: string): Promise<AdminResult<{ id: string }>> {
  if (!validVariant(input)) return { ok: false, reason: 'invalid-input' };
  const product = await prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!product) return { ok: false, reason: 'not-found' };

  const skuOwner = await prisma.variant.findUnique({ where: { sku: input.sku }, select: { id: true } });
  if (skuOwner && skuOwner.id !== variantId) return { ok: false, reason: 'sku-taken' };

  if (variantId) {
    const updated = await prisma.variant.updateMany({
      where: { id: variantId, productId },
      data: input,
    });
    if (updated.count !== 1) return { ok: false, reason: 'not-found' };
    return { ok: true, value: { id: variantId } };
  }

  const created = await prisma.variant.create({
    data: { productId, ...input },
    select: { id: true },
  });
  return { ok: true, value: created };
}

/** Archive instead of hard-delete: past orders keep their references; catalog hides archived rows. */
export async function archiveProduct(id: string, archived: boolean): Promise<AdminResult<{ id: string }>> {
  const updated = await prisma.product.updateMany({
    where: { id },
    data: archived ? { archivedAt: new Date(), status: 'DRAFT' } : { archivedAt: null, status: 'DRAFT' },
  });
  if (updated.count !== 1) return { ok: false, reason: 'not-found' };
  return { ok: true, value: { id } };
}

/** Deletes the variant; order history keeps its snapshot (variantId set null by FK), cart lines cascade away. */
export async function deleteVariant(productId: string, variantId: string): Promise<AdminResult<{ id: string }>> {
  const deleted = await prisma.variant.deleteMany({ where: { id: variantId, productId } });
  if (deleted.count !== 1) return { ok: false, reason: 'not-found' };
  return { ok: true, value: { id: variantId } };
}
