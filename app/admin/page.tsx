import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { NEXT_ACTION_LABEL, ORDER_STATUS_LABEL, nextStatuses } from '@/lib/order-lifecycle';
import { formatBdt } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { approveReturnAction, rejectReturnAction, setOrderStatus, setProductStatus, setReviewVisibility } from './actions';
import { createCouponAction, deleteCouponAction, toggleCouponAction } from './products/actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (user?.role !== 'ADMIN') notFound();

  const [{ error }, products, orders, reviews, coupons] = await Promise.all([
    searchParams,
    prisma.product.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: {
        category: { select: { name: true } },
        variants: { select: { stock: true } },
      },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { items: { select: { id: true, quantity: true } }, returnRequests: { where: { status: 'PENDING' }, select: { id: true, reason: true }, take: 1 } },
    }),
    prisma.review.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        product: { select: { title: true } },
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.coupon.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
  ]);
  const errorMessage =
    error === 'invalid-transition'
      ? 'That status change is not allowed from the current status.'
      : error === 'not-found'
        ? 'Record not found.'
        : error === 'invalid-input'
          ? 'Check the coupon/product fields and try again.'
          : error === 'coupon-code-taken' || error === 'sku-taken'
            ? 'That code or SKU already exists.'
            : undefined;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Admin</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Orders and product availability. Product, coupon, and customer editors arrive in later phases.
          </p>
        </div>
        <a href="/account" className="text-sm font-semibold text-amber-700 dark:text-amber-400">
          Back to account
        </a>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
        >
          {errorMessage}
        </p>
      )}

      <h2 className="mt-8 text-lg font-black">Orders</h2>
      {orders.length === 0 ? (
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">No orders yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 dark:border-slate-800 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
                return (
                  <tr key={order.id} className="border-b border-gray-100 last:border-0 dark:border-slate-800 align-top">
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold">{order.orderNumber}</span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {order.createdAt.toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {order.shippingName}
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {order.shippingPhone} · {order.shippingCity}
                      </span>
                    </td>
                    <td className="px-4 py-3">{itemCount}</td>
                    <td className="px-4 py-3 font-bold">
                      {formatBdt(order.total)}
                      <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">
                        {order.paymentMethod} · {order.paymentStatus.replaceAll('_', ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                        {ORDER_STATUS_LABEL[order.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {nextStatuses(order.status).map((to) => (
                          <form key={to} action={setOrderStatus}>
                            <input type="hidden" name="orderId" value={order.id} />
                            <input type="hidden" name="status" value={to} />
                            <button
                              type="submit"
                              className={
                                to === 'CANCELLED'
                                  ? 'rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:border-red-400 dark:border-red-900 dark:text-red-400'
                                  : 'rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:border-amber-400 dark:border-slate-700'
                              }
                            >
                              {NEXT_ACTION_LABEL[to] ?? to}
                            </button>
                          </form>
                        ))}
                        {order.returnRequests[0] && (
                          <>
                            <span className="w-full text-xs font-bold text-amber-700 dark:text-amber-400">
                              Return requested: {order.returnRequests[0].reason}
                            </span>
                            <form action={approveReturnAction}>
                              <input type="hidden" name="returnId" value={order.returnRequests[0].id} />
                              <button type="submit" className="rounded-lg bg-amber-400 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300">Approve return</button>
                            </form>
                            <form action={rejectReturnAction}>
                              <input type="hidden" name="returnId" value={order.returnRequests[0].id} />
                              <button type="submit" className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:border-red-400 dark:border-red-900 dark:text-red-400">Reject return</button>
                            </form>
                          </>
                        )}
                        {nextStatuses(order.status).length === 0 && (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-8 text-lg font-black">Reviews</h2>
      {reviews.length === 0 ? (
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">No reviews yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-200 dark:border-slate-800 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Review</th>
                <th className="px-4 py-3">Visible</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((review) => (
                <tr key={review.id} className="border-b border-gray-100 last:border-0 dark:border-slate-800 align-top">
                  <td className="px-4 py-3 font-medium">{review.product.title}</td>
                  <td className="px-4 py-3">
                    <span className="font-bold">{review.rating}★</span>{' '}
                    {review.title && <span className="font-bold">{review.title} · </span>}
                    <span className="text-gray-600 dark:text-gray-400">{review.body}</span>
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {review.user.name ?? review.user.email} ·{' '}
                      {review.createdAt.toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                    </span>
                  </td>
                  <td className="px-4 py-3">{review.isVisible ? 'Yes' : 'Hidden'}</td>
                  <td className="px-4 py-3">
                    <form action={setReviewVisibility}>
                      <input type="hidden" name="reviewId" value={review.id} />
                      <input type="hidden" name="visible" value={review.isVisible ? 'false' : 'true'} />
                      <button
                        type="submit"
                        className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-semibold hover:border-amber-400 dark:border-slate-700"
                      >
                        {review.isVisible ? 'Hide' : 'Unhide'}
                      </button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-black">Products</h2>
        <Link href="/admin/products/new" className="rounded-lg bg-amber-400 px-3 py-1.5 text-sm font-bold text-slate-950 hover:bg-amber-300">
          New product
        </Link>
      </div>
      <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900">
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
                      <div className="flex flex-wrap gap-1.5">
                      <Link
                        href={`/admin/products/${product.id}/edit`}
                        className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-semibold hover:border-amber-400 dark:border-slate-700"
                      >
                        Edit
                      </Link>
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
                      </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-lg font-black">Coupons</h2>
      <div className="mt-3 grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-start">
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {coupons.length === 0 ? (
            <p className="p-4 text-sm text-gray-600 dark:text-gray-400">No coupons yet.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 dark:border-slate-800 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Used</th><th className="px-4 py-3">Active</th><th className="px-4 py-3">Actions</th></tr>
              </thead>
              <tbody>
                {coupons.map((coupon) => (
                  <tr key={coupon.id} className="border-b border-gray-100 last:border-0 dark:border-slate-800">
                    <td className="px-4 py-3 font-mono font-bold">{coupon.code}</td>
                    <td className="px-4 py-3">{coupon.discountType === 'PERCENT' ? `${coupon.value}%` : formatBdt(coupon.value)}{coupon.minSubtotal > 0 ? ` · min ${formatBdt(coupon.minSubtotal)}` : ''}</td>
                    <td className="px-4 py-3">{coupon.usedCount}{coupon.maxUses !== null ? ` / ${coupon.maxUses}` : ''}</td>
                    <td className="px-4 py-3">{coupon.isActive ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <form action={toggleCouponAction}>
                          <input type="hidden" name="couponId" value={coupon.id} />
                          <input type="hidden" name="isActive" value={coupon.isActive ? 'false' : 'true'} />
                          <button type="submit" className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-semibold hover:border-amber-400 dark:border-slate-700">{coupon.isActive ? 'Deactivate' : 'Activate'}</button>
                        </form>
                        <form action={deleteCouponAction}>
                          <input type="hidden" name="couponId" value={coupon.id} />
                          <button type="submit" className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:border-red-400 dark:border-red-900 dark:text-red-400">Delete</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <form action={createCouponAction} className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid gap-3 text-sm">
          <h3 className="font-bold">Create coupon</h3>
          <label className="grid gap-1"><span className="font-medium">Code</span><input name="code" required maxLength={40} placeholder="WELCOME10" className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2" /></label>
          <label className="grid gap-1"><span className="font-medium">Description (optional)</span><input name="description" maxLength={200} className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2" /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1"><span className="font-medium">Type</span>
              <select name="discountType" defaultValue="PERCENT" className="rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"><option value="PERCENT">Percent %</option><option value="FIXED">Fixed ৳</option></select></label>
            <label className="grid gap-1"><span className="font-medium">Value (% or ৳)</span><input name="value" required inputMode="decimal" className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2" /></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1"><span className="font-medium">Min subtotal ৳</span><input name="minSubtotal" inputMode="decimal" placeholder="0" className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2" /></label>
            <label className="grid gap-1"><span className="font-medium">Max uses</span><input name="maxUses" inputMode="numeric" placeholder="∞" className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2" /></label>
            <label className="grid gap-1"><span className="font-medium">Expires</span><input name="expiresAt" type="date" className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2" /></label>
          </div>
          <button type="submit" className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 hover:bg-amber-300 justify-self-start">Create coupon</button>
        </form>
      </div>
    </div>
  );
}
