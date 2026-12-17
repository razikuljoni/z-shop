import { prisma } from './prisma';
import { slugify } from './slug';
import { isAllowedImageUrl } from './media';
import type { AdminResult } from './admin-products';

export interface CategoryInput {
  name: string;
  description: string | null;
  imageUrl: string | null;
}

function validCategory(input: CategoryInput): boolean {
  if (input.name.length < 2 || input.name.length > 80) return false;
  if (input.description && input.description.length > 500) return false;
  if (input.imageUrl && !isAllowedImageUrl(input.imageUrl)) return false;
  return true;
}

async function uniqueCategorySlug(name: string): Promise<string> {
  const base = slugify(name) || 'category';
  let candidate = base;
  for (let n = 2; ; n += 1) {
    const taken = await prisma.category.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!taken) return candidate;
    candidate = `${base}-${n}`;
  }
}

export async function createCategory(input: CategoryInput): Promise<AdminResult<{ id: string; slug: string }>> {
  if (!validCategory(input)) return { ok: false, reason: 'invalid-input' };
  const duplicate = await prisma.category.findUnique({ where: { name: input.name }, select: { id: true } });
  if (duplicate) return { ok: false, reason: 'sku-taken' };
  const slug = await uniqueCategorySlug(input.name);
  const created = await prisma.category.create({
    data: { name: input.name, slug, description: input.description, imageUrl: input.imageUrl },
    select: { id: true, slug: true },
  });
  return { ok: true, value: created };
}

/** Category slug stays stable so existing /category/[slug] links keep working. */
export async function updateCategory(id: string, input: CategoryInput): Promise<AdminResult<{ id: string }>> {
  if (!validCategory(input)) return { ok: false, reason: 'invalid-input' };
  const existing = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return { ok: false, reason: 'not-found' };
  const duplicate = await prisma.category.findFirst({
    where: { name: input.name, id: { not: id } },
    select: { id: true },
  });
  if (duplicate) return { ok: false, reason: 'sku-taken' };
  await prisma.category.update({
    where: { id },
    data: { name: input.name, description: input.description, imageUrl: input.imageUrl },
  });
  return { ok: true, value: { id } };
}

/** Products keep an FK restrict, so categories with products cannot be deleted. */
export async function deleteCategory(id: string): Promise<AdminResult<{ id: string }>> {
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) return { ok: false, reason: 'category-not-found' };
  const deleted = await prisma.category.deleteMany({ where: { id } });
  if (deleted.count !== 1) return { ok: false, reason: 'not-found' };
  return { ok: true, value: { id } };
}
