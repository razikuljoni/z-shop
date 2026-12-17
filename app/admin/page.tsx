import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';
import { listRecentAudit } from '@/lib/audit';
import { OrderStatusBadge } from '@/components/admin/OrderStatusBadge';

export const dynamic = 'force-dynamic';

function startOfTodayDhaka(): Date {
  const now = new Date();
  const dhaka = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const startUtcMidnight = Date.UTC(dhaka.getUTCFullYear(), dhaka.getUTCMonth(), dhaka.getUTCDate());
  return new Date(startUtcMidnight - 6 * 60 * 60 * 1000);
}

function ageLabel(date: Date): string {
  const hours = Math.floor((Date.now() - date.getTime()) / 3_600_000);
  if (hours < 1) return `${Math.max(1, Math.floor((Date.now() - date.getTime()) / 60_000))}m`;
  if (hours < 48) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export default async function AdminDashboardPage() {
  await requirePermission('dashboard:view', { page: true });
  const today = startOfTodayDhaka();

  const [
    ordersToday,
    pendingOrders,
    awaitingShip,
    deliveredEventsToday,
    codToCollect,
    codCollectedToday,
    lowStock,
    returnsPending,
    deliveredRevenue,
    recentAudit,
  ] = await Promise.all([
    prisma.order.count({ where: { createdAt: { gte: today } } }),
    prisma.order.findMany({
      where: { status: 'PENDING_CONFIRMATION' },
      orderBy: { createdAt: 'asc' },
      take: 20,
      select: { id: true, orderNumber: true, shippingName: true, shippingPhone: true, total: true, createdAt: true },
    }),
    prisma.order.count({ where: { status: { in: ['CONFIRMED', 'PACKED'] } } }),
    prisma.orderEvent.findMany({
      where: { type: 'STATUS_CHANGE', toStatus: 'DELIVERED', createdAt: { gte: today } },
      select: { orderId: true },
    }),
    prisma.order.aggregate({
      where: {
        paymentMethod: 'COD',
        paymentStatus: 'UNPAID',
        status: { notIn: ['CANCELLED', 'RETURNED', 'RETURNED_TO_STORE'] },
      },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: { paymentMethod: 'COD', paymentStatus: 'PAID', paidAt: { gte: today } },
      _sum: { total: true },
    }),
    prisma.variant.findMany({
      where: { stock: { lte: 5 }, product: { status: 'ACTIVE', archivedAt: null } },
      orderBy: [{ stock: 'asc' }, { name: 'asc' }],
      take: 15,
      select: { id: true, name: true, sku: true, stock: true, product: { select: { id: true, title: true } } },
    }),
    prisma.returnRequest.count({ where: { status: 'PENDING' } }),
    prisma.order.aggregate({ where: { status: 'DELIVERED' }, _sum: { total: true } }),
    listRecentAudit(12),
  ]);

  const deliveredToday = new Set(deliveredEventsToday.map((event) => event.orderId)).size;

  const kpis = [
    { label: 'Orders today', value: String(ordersToday) },
    { label: 'Awaiting shipment', value: String(awaitingShip) },
    { label: 'Delivered today', value: String(deliveredToday) },
    { label: 'COD to collect', value: formatBdt(codToCollect._sum.total ?? 0) },
    { label: 'COD collected today', value: formatBdt(codCollectedToday._sum.total ?? 0) },
    { label: 'Delivered revenue', value: formatBdt(deliveredRevenue._sum.total ?? 0) },
    { label: 'Returns pending', value: String(returnsPending) },
    { label: 'Low stock variants', value: String(lowStock.length) },
  ];

  return (
    <div className="space-y-8">
      <section aria-label="Key metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-line bg-card p-4 shadow-soft">
            <p className="text-xs font-medium text-muted">{kpi.label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-ink">{kpi.value}</p>
          </div>
        ))}
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">Pending confirmation (oldest first)</h2>
          <Link href="/admin/orders?status=PENDING_CONFIRMATION" className="text-sm font-semibold text-primary hover:underline">
            All pending
          </Link>
        </div>
        {pendingOrders.length === 0 ? (
          <p className="mt-2 text-sm text-body">No orders waiting for confirmation.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Age</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {pendingOrders.map((order) => (
                  <tr key={order.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <Link href={`/admin/orders/${order.id}`} className="font-mono font-semibold text-primary hover:underline">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {order.shippingName}
                      <span className="block text-xs text-muted">{order.shippingPhone}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">{formatBdt(order.total)}</td>
                    <td className="px-4 py-3 tabular-nums text-muted">{ageLabel(order.createdAt)}</td>
                    <td className="px-4 py-3"><OrderStatusBadge status="PENDING_CONFIRMATION" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-ink">Low stock</h2>
            <Link href="/admin/products" className="text-sm font-semibold text-primary hover:underline">Products</Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="mt-2 text-sm text-body">No active variants at 5 or fewer units.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-card text-sm">
              {lowStock.map((variant) => (
                <li key={variant.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <Link href={`/admin/products/${variant.product.id}/edit`} className="font-medium text-ink hover:text-primary">
                      {variant.product.title}
                    </Link>
                    <span className="block text-xs text-muted">{variant.name} · {variant.sku}</span>
                  </div>
                  <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">{variant.stock} left</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="text-lg font-bold text-ink">Recent admin activity</h2>
          {recentAudit.length === 0 ? (
            <p className="mt-2 text-sm text-body">No admin activity recorded yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-card text-sm">
              {recentAudit.map((entry) => (
                <li key={entry.id} className="px-4 py-2.5">
                  <span className="font-mono text-xs font-semibold text-primary">{entry.action}</span>
                  <span className="text-body"> · {entry.targetType} {entry.targetId}</span>
                  <span className="block text-xs text-muted">
                    {entry.actorEmail ?? 'system'} · {entry.createdAt.toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
