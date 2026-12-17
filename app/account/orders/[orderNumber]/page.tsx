import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download, MapPin, Phone, RotateCcw } from 'lucide-react';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { ORDER_STATUS_LABEL } from '@/lib/order-lifecycle';
import { requestReturnAction } from '@/app/returns/actions';
import { OrderTimeline } from '@/components/store/OrderTimeline';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { cancelOrderAction, reorderAction } from '../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order details',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  'already-pending': 'A return request is already pending for this order.',
  'not-eligible': 'Returns are available on delivered orders you placed.',
  'invalid-reason': 'Add a short reason (at least 3 characters) and try again.',
  'not-cancellable': 'This order can no longer be cancelled because it has already shipped.',
  'not-found': 'We could not find that order in your account.',
};

const ZONE_LABEL = { INSIDE_DHAKA: 'Inside Dhaka', OUTSIDE_DHAKA: 'Outside Dhaka' } as const;

export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const user = await requireAccountUser('/account/orders');
  const [{ orderNumber }, { error, notice }] = await Promise.all([params, searchParams]);
  const order = await prisma.order.findFirst({
    where: { orderNumber: decodeURIComponent(orderNumber), userId: user.id },
    include: {
      items: {
        orderBy: { id: 'asc' },
        include: {
          review: { select: { id: true } },
          product: { select: { slug: true } },
        },
      },
      returnRequests: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!order) notFound();

  const canCancel = order.status === 'PENDING_CONFIRMATION' || order.status === 'CONFIRMED';
  const latestReturn = order.returnRequests[0];
  const pendingReturn = latestReturn?.status === 'PENDING';

  return (
    <div className="space-y-5">
      <div>
        <Link href="/account/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
          <ArrowLeft size={16} aria-hidden="true" /> All orders
        </Link>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-lg font-semibold text-ink">{order.orderNumber}</h2>
          <Badge>{ORDER_STATUS_LABEL[order.status]}</Badge>
        </div>
        <p className="mt-1 text-sm text-muted">
          Placed {order.createdAt.toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {ERROR_MESSAGES[error] ?? 'That action could not be completed. Please try again.'}
        </p>
      )}
      {notice === 'cancelled' && (
        <p role="status" className="rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">
          Order cancelled. Any reserved stock and coupon use were released.
        </p>
      )}
      {notice === 'return-requested' && (
        <p role="status" className="rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">
          Return request received. We will review it and update you by email.
        </p>
      )}

      <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
        <h3 className="text-base font-semibold text-ink">Progress</h3>
        <div className="mt-4">
          <OrderTimeline status={order.status} />
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h3 className="text-base font-semibold text-ink">Items</h3>
            <ul className="mt-3 divide-y divide-line">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div>
                    <Link href={`/products/${item.product.slug}`} className="font-medium text-ink hover:text-primary hover:underline">
                      {item.title}
                    </Link>
                    <p className="text-xs text-muted">
                      {item.variantName ? `${item.variantName} · ` : ''}SKU {item.sku} · {formatPrice(item.unitPrice)} × {item.quantity}
                    </p>
                    {order.status === 'DELIVERED' && !item.review && (
                      <Link href={`/products/${item.product.slug}#reviews`} className="mt-1 inline-block text-xs font-semibold text-primary hover:underline">
                        Write a review
                      </Link>
                    )}
                    {item.review && <p className="mt-1 text-xs text-success">Reviewed</p>}
                  </div>
                  <p className="shrink-0 font-semibold text-ink">{formatPrice(item.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm text-body">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                  <dd>−{formatPrice(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between"><dt>Delivery ({ZONE_LABEL[order.shippingZone]})</dt><dd>{formatPrice(order.deliveryCharge)}</dd></div>
              <div className="flex justify-between pt-1 text-base font-bold text-ink"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
            </dl>
          </section>

          {order.status === 'DELIVERED' && (
            <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
              <h3 className="flex items-center gap-2 text-base font-semibold text-ink">
                <RotateCcw size={17} className="text-primary" aria-hidden="true" /> Return this order
              </h3>
              {pendingReturn ? (
                <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm font-medium text-warning">
                  Return requested — waiting for our review. Reason: {latestReturn.reason}
                </p>
              ) : (
                <>
                  <p className="mt-2 text-sm text-body">
                    COD refund method: cash paid back when our courier collects the returned item and it passes inspection.
                  </p>
                  {latestReturn?.status === 'REJECTED' && (
                    <p className="mt-3 rounded-lg bg-surface-muted px-3 py-2 text-sm text-body">
                      The previous request was not approved{latestReturn.adminNote ? `: ${latestReturn.adminNote}` : ''}. You can ask again below.
                    </p>
                  )}
                  <form action={requestReturnAction} className="mt-3 grid gap-2">
                    <input type="hidden" name="orderId" value={order.id} />
                    <label htmlFor="return-reason" className="text-sm font-medium text-ink">Return reason</label>
                    <textarea
                      id="return-reason"
                      name="reason"
                      required
                      minLength={3}
                      maxLength={500}
                      rows={3}
                      placeholder="e.g. Item arrived damaged"
                      className="w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-base text-ink sm:text-sm"
                    />
                    <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'md', className: 'justify-self-start' })}>
                      Request return
                    </button>
                  </form>
                </>
              )}
            </section>
          )}
          {order.status === 'RETURNED' && (
            <p className="rounded-2xl border border-success/30 bg-success-soft p-4 text-sm font-medium text-success">
              Return approved — stock and any COD payment have been reversed.
            </p>
          )}
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h3 className="text-base font-semibold text-ink">Delivery &amp; payment</h3>
            <address className="mt-3 flex gap-2 text-sm not-italic text-body">
              <MapPin size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                <span className="block font-medium text-ink">{order.shippingName}</span>
                <span className="flex items-center gap-1 text-xs text-muted"><Phone size={12} aria-hidden="true" />{order.shippingPhone}</span>
                <span className="mt-1 block">{order.shippingAddress}</span>
                <span className="block">{order.shippingCity} · {ZONE_LABEL[order.shippingZone]}</span>
              </span>
            </address>
            <p className="mt-3 border-t border-line pt-3 text-sm text-body">
              {order.paymentMethod === 'COD' ? 'Cash on delivery' : 'Online payment'} · {order.paymentStatus}
            </p>
            {order.note && <p className="mt-2 text-xs text-muted">Note: {order.note}</p>}
          </section>

          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h3 className="text-base font-semibold text-ink">Actions</h3>
            <div className="mt-3 grid gap-2">
              <a
                href={`/account/orders/${encodeURIComponent(order.orderNumber)}/invoice`}
                className={buttonVariants({ variant: 'secondary', size: 'md' })}
              >
                <Download size={17} aria-hidden="true" /> Download invoice
              </a>
              <form action={reorderAction}>
                <input type="hidden" name="orderNumber" value={order.orderNumber} />
                <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'md', className: 'w-full' })}>
                  Reorder items
                </button>
              </form>
              {canCancel && (
                <form action={cancelOrderAction}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <ConfirmSubmitButton
                    confirmMessage="Cancel this order? Reserved stock and any coupon use will be released."
                    className={buttonVariants({ variant: 'danger', size: 'md', className: 'w-full' })}
                  >
                    Cancel order
                  </ConfirmSubmitButton>
                </form>
              )}
              <Link href="/help" className={buttonVariants({ variant: 'ghost', size: 'md' })}>
                Need help with this order?
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
