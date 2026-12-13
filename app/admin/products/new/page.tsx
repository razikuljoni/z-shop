import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ProductForm, VariantFields, type ProductFormValues } from '@/components/admin/ProductForm';
import { createProductAction } from '../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'New product',
  robots: { index: false, follow: false },
};

const ERROR_LABEL: Record<string, string> = {
  'invalid-input': 'Check the fields: title, a valid category, base price above ৳0, SKU, and stock are required; compare-at price must be at least the base price.',
  'sku-taken': 'That SKU already exists. Use a unique SKU.',
  'category-not-found': 'Choose a valid category.',
  'slug-taken': 'That product URL slug is taken.',
};

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user?.role !== 'ADMIN') notFound();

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
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/admin" className="text-sm font-semibold text-amber-700 dark:text-amber-400">← Back to admin</Link>
      <h1 className="mt-3 text-2xl font-black">New product</h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
        Starts as Draft unless you publish it. The URL slug is generated from the title.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {ERROR_LABEL[error] ?? 'Could not create the product.'}
        </p>
      )}

      <div className="mt-5 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <ProductForm categories={categories} values={values} action={createProductAction} submitLabel="Create product">
          <div>
            <h2 className="font-bold">First variant</h2>
            <div className="mt-2">
              <VariantFields name="Default" />
            </div>
          </div>
        </ProductForm>
      </div>
    </div>
  );
}
