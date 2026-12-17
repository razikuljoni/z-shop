import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { ORDER_STATUS_LABEL } from '@/lib/order-lifecycle';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Orders',
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  'already-pending': 'A return request is already pending for this order.',
  'not-eligible': 'Returns are available on delivered orders you placed.',
  'invalid-reason': 'Add a short reason (at least 3 characters) and try again.',
  'not-found': 'We could not find that order in your account.',
  'not-cancellable': 'This order can no longer be cancelled because it has already shipped.',
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireAccountUser('/account/orders');
  const { error } = await searchParams;
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      returnRequests: { select: { status: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      items: {
        select: {
          id: true,
          title: true,
          quantity: true,
          lineTotal: true,
          review: { select: { id: true } },
          product: { select: { slug: true } },
        },
      },
    },
  });

  return (
    <div>
      <h2 className="text-lg font-semibold text-ink">Orders</h2>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {ERRORS[error] ?? 'That action could not be completed. Please try again.'}
        </p>
      )}
      {orders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-card p-8 text-center text-sm text-muted">
          <p className="font-medium text-ink">No orders yet.</p>
          <p className="mt-1">Orders you place at checkout will appear here with their status and tracking.</p>
          <Link href="/search" className={buttonVariants({ variant: 'primary', size: 'md', className: 'mt-4' })}>
            Browse products
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((order) => {
            const pendingReturn = order.returnRequests[0]?.status === 'PENDING';
            return (
              <li key={order.id} className="rounded-2xl border border-line bg-card p-4 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/account/orders/${order.orderNumber}`}
                      className="font-mono text-sm font-semibold text-ink hover:text-primary hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="mt-1 text-xs text-muted">
                      {order.createdAt.toLocaleDateString('en-BD', { dateStyle: 'medium' })} ·{' '}
                      {order.items.reduce((sum, item) => sum + item.quantity, 0)} item(s) ·{' '}
                      {order.paymentMethod === 'COD' ? 'Cash on delivery' : 'Online payment'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {pendingReturn && <Badge variant="warning">Return pending</Badge>}
                    <Badge>{ORDER_STATUS_LABEL[order.status]}</Badge>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-sm text-body">
                  {order.items.slice(0, 3).map((item) => (
                    <li key={item.id} className="flex justify-between gap-3">
                      <span className="truncate">{item.title} × {item.quantity}</span>
                      <span className="shrink-0 font-medium text-ink">{formatPrice(item.lineTotal)}</span>
                    </li>
                  ))}
                  {order.items.length > 3 && <li className="text-xs text-muted">+ {order.items.length - 3} more item(s)</li>}
                </ul>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                  <p className="text-sm font-bold text-ink">{formatPrice(order.total)}</p>
                  <Link
                    href={`/account/orders/${order.orderNumber}`}
                    className="inline-flex h-11 items-center gap-1 rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
                  >
                    View order <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
