import Link from 'next/link';
import { Check, Circle, MapPin, Package, Phone, Search } from 'lucide-react';
import { trackOrder, trackingSteps } from '@/lib/order-tracking';
import { formatPrice } from '@/lib/money';
import { ORDER_STATUS_LABEL } from '@/lib/order-lifecycle';
import { pageMetadata } from '@/lib/seo';
import type { OrderStatus } from '../../prisma/generated/client';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  title: 'Track your order',
  description: 'Track your Z Shop order with your order number and phone number.',
  path: '/track',
});

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ number?: string; phone?: string }>;
}) {
  const params = await searchParams;
  const number = (params.number ?? '').trim();
  const phone = (params.phone ?? '').trim();
  const attempted = Boolean(number || phone);
  const order = attempted && number && phone ? await trackOrder(number, phone) : null;

  return (
    <div className="mx-auto max-w-[760px] px-4 py-8 sm:py-10">
      <h1 className="text-2xl font-bold text-ink sm:text-[32px]">Track your order</h1>
      <p className="mt-2 text-sm text-body">
        Enter your order number and the mobile number you used at checkout. If you placed an order while signed in,
        you can also find it under{' '}
        <Link href="/account/orders" className="font-semibold text-primary hover:underline">
          My Orders
        </Link>
        .
      </p>

      <form method="get" action="/track" className="mt-6 rounded-2xl border border-line bg-card p-5 shadow-soft">
        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div className="grid gap-1.5">
            <label htmlFor="track-number" className="text-sm font-medium text-ink">
              Order number
            </label>
            <input
              id="track-number"
              name="number"
              defaultValue={number}
              placeholder="ZS-20261217-ABC123"
              autoComplete="off"
              className="h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-base text-ink placeholder:text-muted sm:text-sm"
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="track-phone" className="text-sm font-medium text-ink">
              Phone number
            </label>
            <input
              id="track-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              defaultValue={phone}
              placeholder="01XXXXXXXXX"
              autoComplete="tel"
              className="h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-base text-ink placeholder:text-muted sm:text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            <Search size={17} aria-hidden="true" /> Track
          </button>
        </div>
        {attempted && !order && (
          <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
            We couldn&apos;t find an order with that number and phone. Check both and try again.
          </p>
        )}
      </form>

      {order && (
        <div className="mt-6 space-y-5">
          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[13px] text-muted">Order</p>
                <p className="font-mono text-lg font-semibold text-ink">{order.orderNumber}</p>
              </div>
              <span className="rounded-full bg-primary-soft px-3 py-1 text-[13px] font-semibold text-primary">
                {ORDER_STATUS_LABEL[order.status as OrderStatus] ?? order.status}
              </span>
            </div>

            <ol className="mt-6 grid gap-0 sm:grid-cols-5" aria-label="Order progress">
              {trackingSteps(order.status).map((step, index) => (
                <li key={step.key} className="relative flex gap-3 pb-5 sm:flex-col sm:items-center sm:pb-0 sm:text-center">
                  {index < 4 && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[13px] top-7 h-[calc(100%-28px)] w-0.5 bg-line sm:left-1/2 sm:top-[13px] sm:h-0.5 sm:w-[calc(100%-26px)]"
                    />
                  )}
                  <span
                    className={
                      step.state === 'upcoming'
                        ? 'relative z-10 flex h-7 w-7 items-center justify-center rounded-full border border-line bg-card text-muted'
                        : step.state === 'current'
                          ? 'relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white'
                          : 'relative z-10 flex h-7 w-7 items-center justify-center rounded-full bg-success text-white'
                    }
                  >
                    {step.state === 'done' ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <Circle size={9} aria-hidden="true" fill="currentColor" />
                    )}
                  </span>
                  <span
                    className={
                      step.state === 'upcoming'
                        ? 'text-sm text-muted'
                        : step.state === 'current'
                          ? 'text-sm font-semibold text-primary'
                          : 'text-sm font-medium text-ink'
                    }
                  >
                    {step.label}
                  </span>
                </li>
              ))}
            </ol>
            {order.status === 'CANCELLED' && (
              <p className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">This order was cancelled.</p>
            )}
            {order.status === 'RETURNED' && (
              <p className="mt-4 rounded-lg bg-surface-muted px-3 py-2 text-sm font-medium text-body">This order was returned.</p>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <Package size={18} aria-hidden="true" className="text-primary" /> Items
            </h2>
            <ul className="mt-3 divide-y divide-line">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <span className="text-body">
                    <span className="font-medium text-ink">{item.title}</span>{' '}
                    <span className="text-muted">({item.variantName}) × {item.quantity}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-ink">{formatPrice(item.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-body">Subtotal</dt>
                <dd className="tabular-nums text-ink">{formatPrice(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Discount</dt>
                  <dd className="tabular-nums">−{formatPrice(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-body">Delivery</dt>
                <dd className="tabular-nums text-ink">{formatPrice(order.deliveryCharge)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h2 className="text-base font-semibold text-ink">Delivery</h2>
            <ul className="mt-3 space-y-2 text-sm text-body">
              <li className="flex gap-2">
                <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <span>
                  {order.shippingName}, {order.shippingCity}
                </span>
              </li>
              <li className="flex gap-2">
                <Phone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <span>
                  {order.paymentMethod === 'COD'
                    ? `Cash on delivery · Pay ${formatPrice(order.total)} when it arrives`
                    : order.paymentStatus === 'PAID'
                      ? 'Paid online'
                      : 'Online payment pending'}
                </span>
              </li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
