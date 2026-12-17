import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { formatBdt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { ProductForm, VariantFields, type ProductFormValues } from '@/components/admin/ProductForm';
import { ImagePreview } from '@/components/admin/ImagePreview';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { deleteVariantAction, saveVariantAction, updateProductAction } from '../../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit product',
  robots: { index: false, follow: false },
};

const ERROR_LABEL: Record<string, string> = {
  'invalid-input': 'Check the fields: title, valid category, base price above ৳0, SKU, stock, and allowlisted image URLs are required; compare-at must be at least base price.',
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
  await requirePermission('products:manage', { page: true });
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
    <div className="mx-auto max-w-3xl">
      <Link href="/admin/products" className="text-sm font-semibold text-primary hover:underline">← All products</Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold text-ink">Edit product</h1>
        {product.archivedAt && <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold text-muted">Archived</span>}
      </div>
      <p className="mt-1 text-sm text-body">
        <span className="font-mono">/products/{product.slug}</span> — the URL slug never changes when you rename.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {ERROR_LABEL[error] ?? 'Could not save changes.'}
        </p>
      )}

      {product.images.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Current product images">
          {product.images.map((image, index) => (
            <ImagePreview key={`${image}-${index}`} src={image} alt={`${product.title} image ${index + 1}`} />
          ))}
        </div>
      )}

      <div className="mt-5 rounded-xl border border-line bg-card p-5 shadow-soft">
        <ProductForm categories={categories} values={values} action={updateProductAction} submitLabel="Save product" productId={product.id} />
      </div>

      <h2 className="mt-8 text-lg font-bold text-ink">Variants</h2>
      <div className="mt-3 space-y-3">
        {product.variants.map((variant) => (
          <section key={variant.id} className="rounded-xl border border-line bg-card p-5 shadow-soft">
            <p className="text-sm text-body">
              Sells at <span className="font-semibold text-ink">{formatBdt(product.basePrice + variant.priceDelta)}</span> · stock {variant.stock}
            </p>
            <form action={saveVariantAction} className="mt-3 grid gap-3">
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="variantId" value={variant.id} />
              <VariantFields name={variant.name} sku={variant.sku} priceDelta={variant.priceDelta} stock={variant.stock} />
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-white hover:bg-primary-hover">
                  Save variant
                </button>
              </div>
            </form>
            <form action={deleteVariantAction} className="mt-2">
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="variantId" value={variant.id} />
              <ConfirmSubmitButton
                confirmMessage="Delete this variant? It will be removed from carts; past orders keep their snapshot."
                className="inline-flex h-9 items-center rounded-lg border border-danger/40 px-3 text-sm font-semibold text-danger hover:border-danger"
              >
                Delete variant
              </ConfirmSubmitButton>
            </form>
          </section>
        ))}
      </div>

      <section className="mt-4 rounded-xl border border-dashed border-line bg-card p-5">
        <h3 className="font-bold text-ink">Add a variant</h3>
        <form action={saveVariantAction} className="mt-3 grid gap-3">
          <input type="hidden" name="productId" value={product.id} />
          <VariantFields />
          <button type="submit" className="inline-flex h-9 items-center justify-self-start rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-primary">
            Add variant
          </button>
        </form>
        <p className="mt-2 text-xs text-muted">
          Deleting a variant removes it from carts; past orders keep their title/price snapshot.
        </p>
      </section>
    </div>
  );
}
