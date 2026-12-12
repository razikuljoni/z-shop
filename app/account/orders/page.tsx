import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';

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

export default async function OrdersPage() {
  const user = await requireAccountUser();
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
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
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
