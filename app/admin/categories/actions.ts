'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { createCategory, deleteCategory, updateCategory, type CategoryInput } from '@/lib/admin-categories';
import { writeAudit } from '@/lib/audit';

function text(formData: FormData, key: string, max = 500): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function categoryInput(formData: FormData): CategoryInput {
  return {
    name: text(formData, 'name', 80),
    description: text(formData, 'description', 500) || null,
    imageUrl: text(formData, 'imageUrl', 2000) || null,
  };
}

export async function createCategoryAction(formData: FormData) {
  const user = await requirePermission('categories:manage');
  const input = categoryInput(formData);
  const result = await createCategory(input);
  if (!result.ok) redirect(`/admin/categories?error=${encodeURIComponent(result.reason)}`);
  await writeAudit(user, 'category.create', 'Category', result.value.id, { name: input.name });
  revalidatePath('/', 'layout');
  redirect('/admin/categories?notice=created');
}

export async function updateCategoryAction(formData: FormData) {
  const user = await requirePermission('categories:manage');
  const id = text(formData, 'categoryId', 64);
  const input = categoryInput(formData);
  if (!id) redirect('/admin/categories?error=not-found');
  const result = await updateCategory(id, input);
  if (!result.ok) redirect(`/admin/categories?error=${encodeURIComponent(result.reason)}`);
  await writeAudit(user, 'category.update', 'Category', id, { name: input.name });
  revalidatePath('/', 'layout');
  redirect('/admin/categories?notice=updated');
}

export async function deleteCategoryAction(formData: FormData) {
  const user = await requirePermission('categories:manage');
  const id = text(formData, 'categoryId', 64);
  if (!id) redirect('/admin/categories?error=not-found');
  const result = await deleteCategory(id);
  if (!result.ok) redirect(`/admin/categories?error=${encodeURIComponent(result.reason)}`);
  await writeAudit(user, 'category.delete', 'Category', id);
  revalidatePath('/', 'layout');
  redirect('/admin/categories?notice=deleted');
}
