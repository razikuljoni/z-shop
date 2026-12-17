import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';
import { ORDER_STATUSES, ORDER_STATUS_LABEL } from '@/lib/order-lifecycle';
import { normalizeBdPhone } from '@/lib/validation';
import { OrderStatusBadge } from '@/components/admin/OrderStatusBadge';
import type { OrderStatus, Prisma } from '../../../prisma/generated/client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin orders',
  robots: { index: false, follow: false },
};

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; error?: string; notice?: string }>;
}) {
  await requirePermission('orders:view', { page: true });
  const { q: rawQ = '', status: rawStatus = '', error } = await searchParams;
  const q = rawQ.trim().slice(0, 100);
  const status = (ORDER_STATUSES as readonly string[]).includes(rawStatus) ? (rawStatus as OrderStatus) : undefined;

  const filters: Prisma.OrderWhereInput[] = [];
  if (status) filters.push({ status });
  if (q) {
    const phone = normalizeBdPhone(q);
    const or: Prisma.OrderWhereInput[] = [
      { orderNumber: { contains: q, mode: 'insensitive' } },
      { shippingName: { contains: q, mode: 'insensitive' } },
      { shippingPhone: { contains: q } },
      { contactEmail: { contains: q, mode: 'insensitive' } },
    ];
    if (phone) or.push({ shippingPhone: { contains: phone } });
    filters.push({ OR: or });
  }

  const orders = await prisma.order.findMany({
    where: filters.length ? { AND: filters } : undefined,
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      orderNumber: true,
      shippingName: true,
      shippingPhone: true,
      total: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      createdAt: true,
      _count: { select: { items: true } },
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">Orders</h2>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          {error === 'invalid-transition'
            ? 'That status change is not allowed from the current status.'
            : error === 'not-found'
              ? 'Order not found.'
              : 'Could not update the order. Try again.'}
        </p>
      )}

      <form method="get" className="grid gap-2 rounded-xl border border-line bg-card p-4 sm:grid-cols-[1fr_180px_auto]">
        <label className="sr-only" htmlFor="order-search">Search orders</label>
        <input
          id="order-search"
          name="q"
          defaultValue={q}
          placeholder="Order number, name, mobile"
          inputMode="search"
          className="h-10 rounded-lg border border-line bg-card px-3 text-sm text-ink"
        />
        <label className="sr-only" htmlFor="order-status">Status</label>
        <select
          id="order-status"
          name="status"
          defaultValue={status ?? ''}
          className="h-10 rounded-lg border border-line bg-card px-3 text-sm text-ink"
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((option) => (
            <option key={option} value={option}>{ORDER_STATUS_LABEL[option]}</option>
          ))}
        </select>
        <button type="submit" className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
          Search
        </button>
      </form>

      {orders.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-sm text-body">No orders match these filters.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Placed</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line last:border-0 align-top">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${order.id}`} className="font-mono font-semibold text-primary hover:underline">
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-ink">{order.shippingName}</span>
                    <a href={`tel:${order.shippingPhone}`} className="block text-xs font-semibold text-primary hover:underline">
                      {order.shippingPhone}
                    </a>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{order._count.items}</td>
                  <td className="px-4 py-3 font-semibold tabular-nums">{formatBdt(order.total)}</td>
                  <td className="px-4 py-3 text-xs">{order.paymentMethod} · {order.paymentStatus}</td>
                  <td className="px-4 py-3"><OrderStatusBadge status={order.status} /></td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {order.createdAt.toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
