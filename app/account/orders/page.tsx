import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';
import { requestReturnAction } from '@/app/returns/actions';

export const metadata: Metadata = {
  title: 'Orders',
  robots: { index: false, follow: false },
};

const STATUS_LABEL = {
  PENDING_CONFIRMATION: 'Pending confirmation',
  CONFIRMED: 'Confirmed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
} as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireAccountUser();
  const { error } = await searchParams;
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      returnRequests: { select: { id: true, status: true, reason: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      items: {
        select: {
          id: true,
          title: true,
          variantName: true,
          quantity: true,
          unitPrice: true,
          lineTotal: true,
          review: { select: { id: true } },
          product: { select: { slug: true } },
        },
      },
    },
  });

  return (
    <div>
      <h2 className="font-bold">Orders</h2>
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error === 'already-pending' ? 'A return request is already pending for this order.' : error === 'not-eligible' ? 'Returns are available on delivered orders you placed.' : 'Add a short reason (at least 3 characters) and try again.'}
        </p>
      )}
      {orders.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-6 text-sm text-gray-600 dark:text-gray-400">
          <p>No orders yet.</p>
          <p className="mt-1">Orders you place at checkout will appear here with their status.</p>
          <Link href="/search" className="mt-3 inline-block font-semibold text-amber-700 dark:text-amber-400">
            Browse products
          </Link>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {orders.map((order) => (
            <li
              key={order.id}
              className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold font-mono">{order.orderNumber}</p>
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-slate-800">
                  {STATUS_LABEL[order.status]}
                </span>
              </div>
              <p className="mt-1 text-gray-600 dark:text-gray-400">
                {order.createdAt.toLocaleDateString('en-BD', { dateStyle: 'medium' })} ·{' '}
                {order.items.length} item{order.items.length === 1 ? '' : 's'} ·{' '}
                {order.paymentMethod === 'COD' ? 'Cash on delivery' : order.paymentMethod}
              </p>

              <ul className="mt-3 space-y-1">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3">
                    <span>
                      {item.title}{' '}
                      <span className="text-gray-500 dark:text-gray-400">
                        ({item.variantName}) × {item.quantity} · {formatBdt(item.unitPrice)}
                      </span>
                      {order.status === 'DELIVERED' && !item.review && (
                        <Link
                          href={`/products/${item.product.slug}#reviews`}
                          className="ml-2 font-semibold text-amber-700 hover:underline dark:text-amber-400"
                        >
                          Review this item
                        </Link>
                      )}
                      {item.review && (
                        <span className="ml-2 text-xs text-emerald-700 dark:text-emerald-400">Reviewed</span>
                      )}
                    </span>
                    <span className="font-bold">{formatBdt(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>

              <dl className="mt-3 space-y-1 border-t border-gray-100 pt-2 text-xs text-gray-600 dark:border-slate-800 dark:text-gray-400">
                <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBdt(order.subtotal)}</dd></div>
                {order.discount > 0 && (
                  <div className="flex justify-between">
                    <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                    <dd>−{formatBdt(order.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between"><dt>Delivery ({order.shippingCity})</dt><dd>{formatBdt(order.deliveryCharge)}</dd></div>
                <div className="flex justify-between text-sm font-black text-gray-900 dark:text-gray-100">
                  <dt>Total</dt><dd>{formatBdt(order.total)}</dd>
                </div>
              </dl>

              {order.status === 'DELIVERED' && (
                <div className="mt-3 border-t border-gray-100 pt-3 dark:border-slate-800">
                  {order.returnRequests[0]?.status === 'PENDING' ? (
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      Return requested — waiting for our review. Reason: {order.returnRequests[0].reason}
                    </p>
                  ) : (
                    <>
                      {order.returnRequests[0]?.status === 'REJECTED' && (
                        <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">Previous return request was not approved. You can ask again below.</p>
                      )}
                      <form action={requestReturnAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="orderId" value={order.id} />
                        <label className="grid flex-1 gap-1 text-xs font-bold min-w-[200px]">
                          Return reason
                          <input name="reason" required minLength={3} maxLength={500} placeholder="e.g. Item arrived damaged" className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-1.5 text-sm font-normal" />
                        </label>
                        <button type="submit" className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold hover:border-amber-400 dark:border-slate-700">Request return</button>
                      </form>
                    </>
                  )}
                </div>
              )}
              {order.status === 'RETURNED' && (
                <p className="mt-3 border-t border-gray-100 pt-3 text-xs font-semibold text-emerald-700 dark:border-slate-800 dark:text-emerald-400">
                  Return approved — stock and any COD payment have been reversed.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
