import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { ImagePreview } from '@/components/admin/ImagePreview';
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin categories',
  robots: { index: false, follow: false },
};

const fieldClass = 'rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink w-full';

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-input': 'Enter a name (2–80 characters); the image URL must be on an allowed host.',
  'sku-taken': 'A category with that name already exists.',
  'category-not-found': 'That category still has products. Move or archive them before deleting it.',
  'not-found': 'Category not found.',
};

export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission('categories:manage', { page: true });
  const { error, notice } = await searchParams;
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { products: true } } },
  });

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-ink">Categories</h2>
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{ERROR_MESSAGES[error] ?? 'Could not update the category.'}</p>}
      {notice && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">Category saved.</p>}

      <div className="space-y-3">
        {categories.length === 0 && <p className="rounded-xl border border-line bg-card p-6 text-sm text-body">No categories yet.</p>}
        {categories.map((category) => (
          <details key={category.id} className="rounded-xl border border-line bg-card p-4 shadow-soft">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3">
              <span className="flex items-center gap-3">
                {category.imageUrl && <ImagePreview src={category.imageUrl} alt={category.name} className="h-10 w-10 rounded-lg border border-line object-cover" />}
                <span>
                  <span className="font-semibold text-ink">{category.name}</span>
                  <span className="block font-mono text-xs text-muted">/category/{category.slug}</span>
                </span>
              </span>
              <span className="text-xs font-medium text-muted">{category._count.products} products</span>
            </summary>
            <div className="mt-4 border-t border-line pt-4">
              <form action={updateCategoryAction} className="grid gap-3">
                <input type="hidden" name="categoryId" value={category.id} />
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-ink">Name</span>
                  <input name="name" required minLength={2} maxLength={80} defaultValue={category.name} className={fieldClass} />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-ink">Description</span>
                  <textarea name="description" maxLength={500} rows={2} defaultValue={category.description ?? ''} className={fieldClass} />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="font-medium text-ink">Image URL (allowed host)</span>
                  <input name="imageUrl" type="url" maxLength={2000} defaultValue={category.imageUrl ?? ''} className={fieldClass} />
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-white hover:bg-primary-hover">
                    Save category
                  </button>
                  <Link href={`/category/${category.slug}`} target="_blank" className="inline-flex h-9 items-center rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-primary">
                    View
                  </Link>
                </div>
              </form>
              <form action={deleteCategoryAction} className="mt-3">
                <input type="hidden" name="categoryId" value={category.id} />
                <ConfirmSubmitButton
                  confirmMessage="Delete this category? This only works when it has no products."
                  className="inline-flex h-9 items-center rounded-lg border border-danger/40 px-3 text-sm font-semibold text-danger hover:border-danger"
                >
                  Delete category
                </ConfirmSubmitButton>
              </form>
            </div>
          </details>
        ))}
      </div>

      <form action={createCategoryAction} className="rounded-xl border border-line bg-card p-5 shadow-soft">
        <h3 className="text-base font-bold text-ink">New category</h3>
        <div className="mt-3 grid gap-3">
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-ink">Name</span>
            <input name="name" required minLength={2} maxLength={80} className={fieldClass} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-ink">Description (optional)</span>
            <textarea name="description" maxLength={500} rows={2} className={fieldClass} />
          </label>
          <label className="grid gap-1 text-sm">
            <span className="font-medium text-ink">Image URL (optional, allowed host)</span>
            <input name="imageUrl" type="url" maxLength={2000} className={fieldClass} />
          </label>
          <button type="submit" className="inline-flex h-9 items-center justify-self-start rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
            Create category
          </button>
        </div>
      </form>
    </div>
  );
}
