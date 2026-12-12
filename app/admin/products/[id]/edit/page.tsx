import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { formatBdt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { ProductForm, VariantFields, type ProductFormValues } from '@/components/admin/ProductForm';
import { deleteVariantAction, saveVariantAction, updateProductAction } from '../../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit product',
  robots: { index: false, follow: false },
};

const ERROR_LABEL: Record<string, string> = {
  'invalid-input': 'Check the fields: title, valid category, base price above ৳0, SKU, and stock are required; compare-at must be at least base price.',
  'sku-taken': 'That SKU already exists on another variant.',
  'category-not-found': 'Choose a valid category.',
  'not-found': 'Product or variant not found.',
};

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user?.role !== 'ADMIN') notFound();

  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const [product, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: { variants: { orderBy: [{ priceDelta: 'asc' }, { name: 'asc' }] } },
    }),
    prisma.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
  ]);
  if (!product) notFound();

  const values: ProductFormValues = {
    title: product.title,
    brand: product.brand ?? '',
    description: product.description,
    categoryId: product.categoryId,
    basePrice: product.basePrice,
    compareAtPrice: product.compareAtPrice,
    status: product.status,
    images: product.images,
    features: product.features,
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/admin" className="text-sm font-semibold text-amber-700 dark:text-amber-400">← Back to admin</Link>
      <h1 className="mt-3 text-2xl font-black">Edit product</h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
        <span className="font-mono">/products/{product.slug}</span> — the URL slug never changes when you rename.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {ERROR_LABEL[error] ?? 'Could not save changes.'}
        </p>
      )}

      <div className="mt-5 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <ProductForm categories={categories} values={values} action={updateProductAction} submitLabel="Save product" productId={product.id} />
      </div>

      <h2 className="mt-8 text-lg font-black">Variants</h2>
      <div className="mt-3 space-y-3">
        {product.variants.map((variant) => (
          <section key={variant.id} className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Sells at {formatBdt(product.basePrice + variant.priceDelta)} · stock {variant.stock}
            </p>
            <form action={saveVariantAction} className="mt-3 grid gap-3">
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="variantId" value={variant.id} />
              <VariantFields name={variant.name} sku={variant.sku} priceDelta={variant.priceDelta} stock={variant.stock} />
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-bold text-slate-950 hover:bg-amber-300">Save variant</button>
              </div>
            </form>
            <form action={deleteVariantAction} className="mt-2">
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="variantId" value={variant.id} />
              <button type="submit" className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-700 hover:border-red-400 dark:border-red-900 dark:text-red-400">
                Delete variant
              </button>
            </form>
          </section>
        ))}
      </div>

      <section className="mt-4 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-5">
        <h3 className="font-bold">Add a variant</h3>
        <form action={saveVariantAction} className="mt-3 grid gap-3">
          <input type="hidden" name="productId" value={product.id} />
          <VariantFields />
          <button type="submit" className="rounded-lg border border-gray-300 dark:border-slate-700 px-3 py-1.5 text-sm font-semibold hover:border-amber-400 justify-self-start">Add variant</button>
        </form>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          Deleting a variant removes it from carts; past orders keep their title/price snapshot.
        </p>
      </section>
    </div>
  );
}
