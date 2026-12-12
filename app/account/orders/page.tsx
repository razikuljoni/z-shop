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
    include: { items: { select: { id: true } } },
  });

  return (
    <div>
      <h2 className="font-bold">Orders</h2>
      {orders.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-6 text-sm text-gray-600 dark:text-gray-400">
          <p>No orders yet.</p>
          <p className="mt-1">
            Checkout is not live yet; orders placed through it will appear here with their status.
          </p>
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
                <p className="font-bold">{order.orderNumber}</p>
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-slate-800">
                  {STATUS_LABEL[order.status]}
                </span>
              </div>
              <p className="mt-1 text-gray-600 dark:text-gray-400">
                {order.createdAt.toLocaleDateString('en-BD', { dateStyle: 'medium' })} ·{' '}
                {order.items.length} item{order.items.length === 1 ? '' : 's'}
              </p>
              <p className="mt-2 font-bold">{formatBdt(order.total)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
