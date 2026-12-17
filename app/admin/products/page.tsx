import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { archiveProductAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin products',
  robots: { index: false, follow: false },
};

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requirePermission('products:view', { page: true });
  const { q: rawQ = '' } = await searchParams;
  const q = rawQ.trim().slice(0, 100);
  const products = await prisma.product.findMany({
    where: q
      ? {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } },
          ],
        }
      : undefined,
    orderBy: [{ archivedAt: 'asc' }, { updatedAt: 'desc' }],
    take: 200,
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      archivedAt: true,
      basePrice: true,
      category: { select: { name: true } },
      variants: { select: { stock: true } },
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">Products</h2>
        <Link href="/admin/products/new" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
          New product
        </Link>
      </div>

      <form method="get" className="grid gap-2 rounded-xl border border-line bg-card p-4 sm:grid-cols-[1fr_auto]">
        <label className="sr-only" htmlFor="product-search">Search products</label>
        <input id="product-search" name="q" defaultValue={q} placeholder="Product title or SKU" className="h-10 rounded-lg border border-line bg-card px-3 text-sm text-ink" />
        <button type="submit" className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">Search</button>
      </form>

      {products.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-sm text-body">No products found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const stock = product.variants.reduce((sum, variant) => sum + variant.stock, 0);
                return (
                  <tr key={product.id} className="border-b border-line last:border-0 align-top">
                    <td className="px-4 py-3">
                      <span className="font-medium text-ink">{product.title}</span>
                      <span className="block font-mono text-xs text-muted">/{product.slug}</span>
                    </td>
                    <td className="px-4 py-3">{product.category.name}</td>
                    <td className="px-4 py-3 tabular-nums">{formatBdt(product.basePrice)}</td>
                    <td className="px-4 py-3 tabular-nums">{stock}</td>
                    <td className="px-4 py-3">
                      <span className={product.archivedAt ? 'rounded-full bg-surface-muted px-2 py-0.5 text-xs font-semibold text-muted' : product.status === 'ACTIVE' ? 'rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success' : 'rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning'}>
                        {product.archivedAt ? 'Archived' : product.status === 'ACTIVE' ? 'Active' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/products/${product.id}/edit`} className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:border-primary">
                          Edit
                        </Link>
                        {!product.archivedAt && product.status === 'ACTIVE' && (
                          <Link href={`/products/${product.slug}`} target="_blank" className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:border-primary">
                            View
                          </Link>
                        )}
                        <form action={archiveProductAction}>
                          <input type="hidden" name="productId" value={product.id} />
                          <input type="hidden" name="archive" value={product.archivedAt ? 'false' : 'true'} />
                          {product.archivedAt ? (
                            <button type="submit" className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold text-primary hover:border-primary">
                              Restore
                            </button>
                          ) : (
                            <ConfirmSubmitButton
                              confirmMessage="Archive this product? It will be hidden from the storefront; past orders are kept."
                              className="inline-flex h-8 items-center rounded-lg border border-danger/40 px-3 text-xs font-semibold text-danger hover:border-danger"
                            >
                              Archive
                            </ConfirmSubmitButton>
                          )}
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
