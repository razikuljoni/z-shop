import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ProductForm, VariantFields, type ProductFormValues } from '@/components/admin/ProductForm';
import { createProductAction } from '../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'New product',
  robots: { index: false, follow: false },
};

const ERROR_LABEL: Record<string, string> = {
  'invalid-input': 'Check the fields: title, a valid category, base price above ৳0, SKU, stock, and allowlisted image URLs are required; compare-at price must be at least the base price.',
  'sku-taken': 'That SKU already exists. Use a unique SKU.',
  'category-not-found': 'Choose a valid category.',
  'slug-taken': 'That product URL slug is taken.',
};

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePermission('products:manage', { page: true });
  const [{ error }, categories] = await Promise.all([
    searchParams,
    prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);

  const values: ProductFormValues = {
    title: '',
    brand: '',
    description: '',
    categoryId: categories[0]?.id ?? '',
    basePrice: 0,
    compareAtPrice: null,
    status: 'DRAFT',
    images: [],
    features: [],
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/products" className="text-sm font-semibold text-primary hover:underline">← All products</Link>
      <h1 className="mt-3 text-2xl font-bold text-ink">New product</h1>
      <p className="mt-1 text-sm text-body">
        Starts as Draft unless you publish it. The URL slug is generated from the title. Image URLs must be on an allowed host.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {ERROR_LABEL[error] ?? 'Could not create the product.'}
        </p>
      )}

      <div className="mt-5 rounded-xl border border-line bg-card p-5 shadow-soft">
        {categories.length === 0 ? (
          <p className="text-sm text-body">
            Create a category first in <Link href="/admin/categories" className="font-semibold text-primary hover:underline">Categories</Link>.
          </p>
        ) : (
          <ProductForm categories={categories} values={values} action={createProductAction} submitLabel="Create product">
            <div>
              <h2 className="font-bold text-ink">First variant</h2>
              <div className="mt-2">
                <VariantFields name="Default" />
              </div>
            </div>
          </ProductForm>
        )}
      </div>
    </div>
  );
}
