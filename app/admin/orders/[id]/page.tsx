import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Download } from 'lucide-react';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';
import { CALL_OUTCOMES, NEXT_ACTION_LABEL, ORDER_STATUS_LABEL, nextStatuses } from '@/lib/order-lifecycle';
import { normalizeBdPhone } from '@/lib/validation';
import { OrderStatusBadge } from '@/components/admin/OrderStatusBadge';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import {
  addOrderNoteAction,
  recordCallOutcomeAction,
  setOrderStatusAction,
  updateFulfilmentAction,
} from '../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin order',
  robots: { index: false, follow: false },
};

const fieldClass = 'w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink';
const btnPrimary = 'inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60';
const btnSecondary = 'inline-flex h-10 items-center justify-center rounded-lg border border-line bg-card px-4 text-sm font-semibold text-ink hover:border-primary disabled:opacity-60';
const btnDanger = 'inline-flex h-10 items-center justify-center rounded-lg border border-danger/40 bg-danger-soft px-4 text-sm font-semibold text-danger hover:border-danger disabled:opacity-60';

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-transition': 'That status change is not allowed from the current status.',
  'not-found': 'Order not found.',
  'invalid-input': 'Enter a reason or value before submitting.',
};

const NOTICE_MESSAGES: Record<string, string> = {
  'status-updated': 'Order status updated and the customer notification was queued.',
  'note-added': 'Order note added.',
  'call-logged': 'Call outcome recorded.',
  'fulfilment-saved': 'Courier and tracking saved.',
};

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission('orders:view', { page: true });
  const [{ id }, { error, notice }] = await Promise.all([params, searchParams]);
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      items: true,
      events: { orderBy: { createdAt: 'asc' } },
      returnRequests: { orderBy: { createdAt: 'desc' } },
      user: { select: { id: true, email: true, name: true, phone: true } },
    },
  });
  if (!order) notFound();

  const transitions = nextStatuses(order.status);
  const telPhone = normalizeBdPhone(order.shippingPhone) ?? order.shippingPhone;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            <ArrowLeft size={15} aria-hidden="true" /> All orders
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h2 className="font-mono text-xl font-bold text-ink">{order.orderNumber}</h2>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-1 text-xs text-muted">
            Placed {order.createdAt.toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' })} · {order.paymentMethod} · {order.paymentStatus}
          </p>
        </div>
        <a href={`/admin/orders/${order.id}/invoice`} className={btnSecondary}>
          <Download size={16} className="mr-1.5" aria-hidden="true" /> Invoice
        </a>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
          {ERROR_MESSAGES[error] ?? 'Could not update the order. Try again.'}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">
          {NOTICE_MESSAGES[notice] ?? 'Saved.'}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5">
          <section className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
            <h3 className="text-base font-bold text-ink">Items</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase text-muted">
                  <tr>
                    <th className="py-2 pr-3">Product</th>
                    <th className="py-2 pr-3">Qty</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2 text-right">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-ink">{item.title}</span>
                        <span className="block text-xs text-muted">{item.variantName} · {item.sku}</span>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{item.quantity}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{formatBdt(item.unitPrice)}</td>
                      <td className="py-2.5 text-right font-semibold tabular-nums">{formatBdt(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="mt-4 ml-auto max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular-nums">{formatBdt(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="tabular-nums">{formatBdt(order.deliveryCharge)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Discount</dt><dd className="tabular-nums">−{formatBdt(order.discount)}</dd></div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink"><dt>Total</dt><dd className="tabular-nums">{formatBdt(order.total)}</dd></div>
            </dl>
          </section>

          <section className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
            <h3 className="text-base font-bold text-ink">Status actions</h3>
            {transitions.length === 0 ? (
              <p className="mt-2 text-sm text-body">This order is in a final state. Approved returns are handled from the Returns tab.</p>
            ) : (
              <div className="mt-3 grid gap-3">
                {transitions.map((next) => (
                  <form key={next} action={setOrderStatusAction} className="grid gap-2 rounded-lg border border-line bg-surface-muted/60 p-3 sm:grid-cols-[1fr_auto]">
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="status" value={next} />
                    <label className="sr-only" htmlFor={`reason-${next}`}>Reason for {ORDER_STATUS_LABEL[next]}</label>
                    <input id={`reason-${next}`} name="reason" placeholder={`Reason for “${ORDER_STATUS_LABEL[next]}” (optional)`} className={fieldClass} />
                    {next === 'CANCELLED' ? (
                      <ConfirmSubmitButton
                        confirmMessage="Cancel this order? Stock and coupon usage will be restored."
                        className={btnDanger}
                      >
                        {NEXT_ACTION_LABEL[next] ?? ORDER_STATUS_LABEL[next]}
                      </ConfirmSubmitButton>
                    ) : next === 'DELIVERED' ? (
                      <ConfirmSubmitButton
                        confirmMessage="Mark this order delivered? COD payment will be recorded as collected."
                        className={btnPrimary}
                      >
                        {NEXT_ACTION_LABEL[next] ?? ORDER_STATUS_LABEL[next]}
                      </ConfirmSubmitButton>
                    ) : (
                      <button type="submit" className={next === 'DELIVERY_FAILED' ? btnDanger : btnPrimary}>
                        {NEXT_ACTION_LABEL[next] ?? ORDER_STATUS_LABEL[next]}
                      </button>
                    )}
                  </form>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
            <h3 className="text-base font-bold text-ink">Timeline</h3>
            {order.events.length === 0 ? (
              <p className="mt-2 text-sm text-body">No events recorded yet.</p>
            ) : (
              <ol className="mt-3 space-y-3 border-l-2 border-line pl-4 text-sm">
                {order.events.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
                    <p className="font-medium text-ink">{event.message}</p>
                    <p className="text-xs text-muted">
                      {event.type.replaceAll('_', ' ').toLowerCase()} · {event.createdAt.toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' })}
                      {event.actorEmail ? ` · ${event.actorEmail}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            <form action={addOrderNoteAction} className="mt-4 grid gap-2">
              <input type="hidden" name="orderId" value={order.id} />
              <label htmlFor="order-note" className="text-xs font-semibold text-muted">Add internal note</label>
              <textarea id="order-note" name="note" required maxLength={1000} rows={2} className={fieldClass} />
              <button type="submit" className={btnSecondary}>Add note</button>
            </form>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
            <h3 className="text-base font-bold text-ink">Customer & delivery</h3>
            <p className="mt-2 font-medium text-ink">{order.shippingName}</p>
            <a href={`tel:${telPhone}`} className="mt-1 inline-flex h-9 items-center rounded-lg bg-primary-soft px-3 text-sm font-semibold text-primary">
              Call {order.shippingPhone}
            </a>
            <p className="mt-2 text-sm text-body">{order.shippingAddress}, {order.shippingCity}</p>
            <p className="text-xs text-muted">{order.shippingZone === 'INSIDE_DHAKA' ? 'Inside Dhaka' : 'Outside Dhaka'}</p>
            {order.contactEmail && <p className="mt-1 text-sm text-muted">{order.contactEmail}</p>}
            {order.note && <p className="mt-2 rounded-lg bg-surface-muted p-2 text-xs text-body">Note: {order.note}</p>}
          </section>

          <section className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
            <h3 className="text-base font-bold text-ink">Confirmation call</h3>
            <form action={recordCallOutcomeAction} className="mt-3 grid gap-2">
              <input type="hidden" name="orderId" value={order.id} />
              <label htmlFor="call-outcome" className="text-xs font-semibold text-muted">Outcome</label>
              <select id="call-outcome" name="outcome" className={fieldClass} required>
                {Object.entries(CALL_OUTCOMES).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <label htmlFor="call-note" className="text-xs font-semibold text-muted">Detail (optional)</label>
              <input id="call-note" name="note" maxLength={500} className={fieldClass} />
              <button type="submit" className={btnSecondary}>Log call outcome</button>
            </form>
          </section>

          <section className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
            <h3 className="text-base font-bold text-ink">Courier & tracking</h3>
            <form action={updateFulfilmentAction} className="mt-3 grid gap-2">
              <input type="hidden" name="orderId" value={order.id} />
              <label htmlFor="courierName" className="text-xs font-semibold text-muted">Courier name</label>
              <input id="courierName" name="courierName" maxLength={80} defaultValue={order.courierName ?? ''} className={fieldClass} />
              <label htmlFor="trackingNumber" className="text-xs font-semibold text-muted">Tracking number</label>
              <input id="trackingNumber" name="trackingNumber" maxLength={80} defaultValue={order.trackingNumber ?? ''} className={fieldClass} />
              <button type="submit" className={btnSecondary}>Save fulfilment</button>
            </form>
          </section>

          {order.returnRequests.length > 0 && (
            <section className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
              <h3 className="text-base font-bold text-ink">Return requests</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {order.returnRequests.map((request) => (
                  <li key={request.id} className="rounded-lg bg-surface-muted p-2">
                    <span className="font-semibold text-ink">{request.status}</span>
                    <span className="block text-xs text-body">{request.reason}</span>
                  </li>
                ))}
              </ul>
              <Link href="/admin/returns" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">Open returns queue</Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
