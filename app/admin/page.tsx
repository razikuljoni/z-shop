import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { setProductStatus } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (user?.role !== 'ADMIN') notFound();

  const products = await prisma.product.findMany({
    orderBy: { updatedAt: 'desc' },
    take: 100,
    include: {
      category: { select: { name: true } },
      variants: { select: { stock: true } },
    },
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Admin</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Product availability. Full product, order, and coupon tools arrive in later phases.
          </p>
        </div>
        <a href="/account" className="text-sm font-semibold text-amber-700 dark:text-amber-400">
          Back to account
        </a>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 dark:border-slate-800 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Stock</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const stock = product.variants.reduce((sum, variant) => sum + variant.stock, 0);
              const nextStatus = product.status === 'ACTIVE' ? 'DRAFT' : 'ACTIVE';
              return (
                <tr key={product.id} className="border-b border-gray-100 last:border-0 dark:border-slate-800">
                  <td className="px-4 py-3 font-medium">{product.title}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{product.category.name}</td>
                  <td className="px-4 py-3">{stock}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                      {product.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <form action={setProductStatus}>
                      <input type="hidden" name="productId" value={product.id} />
                      <input type="hidden" name="status" value={nextStatus} />
                      <button
                        type="submit"
                        className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-semibold hover:border-amber-400 dark:border-slate-700"
                      >
                        {product.status === 'ACTIVE' ? 'Set draft' : 'Publish'}
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
