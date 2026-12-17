import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, MapPin, Phone, Truck } from 'lucide-react';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { getCurrentUser } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const loadOrder = cache(async (number: string | undefined) => {
  if (!number) return null;
  const [user, cookieStore] = await Promise.all([getCurrentUser(), cookies()]);
  const recent = cookieStore.get('zshop_recent_order')?.value;
  const order = await prisma.order.findUnique({
    where: { orderNumber: number },
    include: { items: true },
  });
  const authorized = order && ((user && order.userId === user.id) || recent === order.orderNumber);
  return order && authorized ? order : null;
});

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ number?: string }>;
}): Promise<Metadata> {
  const { number } = await searchParams;
  const order = await loadOrder(number);
  if (!order) notFound();
  return { title: 'Order placed', robots: { index: false, follow: false } };
}

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ number?: string; payment?: string }>;
}) {
  const { number, payment } = await searchParams;
  const order = await loadOrder(number);
  if (!order) notFound();
  const user = await getCurrentUser();

  const online = order.paymentMethod === 'SSLCOMMERZ';
  const paidOnline = online && order.paymentStatus === 'PAID';
  const pendingOnline = online && !paidOnline;

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8 sm:py-10">
      <div className="flex items-start gap-3">
        <CheckCircle2 size={32} aria-hidden="true" className="mt-0.5 shrink-0 text-success" />
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-[32px]">Order placed</h1>
          <p className="mt-1 text-sm text-body">
            Order number <span className="font-mono font-semibold text-ink">{order.orderNumber}</span>
          </p>
        </div>
      </div>

      <div
        className={
          pendingOnline
            ? 'mt-5 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm font-medium text-warning'
            : 'mt-5 rounded-xl border border-success/30 bg-success-soft px-4 py-3 text-sm font-medium text-success'
        }
      >
        {online
          ? paidOnline
            ? 'Online payment received. Your order is pending confirmation.'
            : payment === 'pending' || pendingOnline
              ? 'Online payment is pending — your order is not confirmed until payment completes.'
              : 'Online payment status is being confirmed.'
          : `Cash on delivery · Pay ${formatPrice(order.total)} when your order arrives. We will call ${order.shippingPhone} to confirm before dispatch.`}
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_320px] md:items-start">
        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <h2 className="text-lg font-semibold text-ink">Items</h2>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3 py-2.5 text-sm">
                <span className="text-body">
                  <span className="font-medium text-ink">{item.title}</span>{' '}
                  <span className="text-muted">
                    ({item.variantName}) × {item.quantity}
                  </span>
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
                <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
                <dd className="tabular-nums">−{formatPrice(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-body">Delivery</dt>
              <dd className="tabular-nums text-ink">{formatPrice(order.deliveryCharge)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
              <dt>{order.paymentMethod === 'COD' ? 'Pay on delivery' : 'Total'}</dt>
              <dd className="tabular-nums">{formatPrice(order.total)}</dd>
            </div>
          </dl>
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h2 className="text-base font-semibold text-ink">Delivery details</h2>
            <ul className="mt-3 space-y-2 text-sm text-body">
              <li className="flex gap-2">
                <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <span>
                  {order.shippingName}, {order.shippingAddress}, {order.shippingCity}
                </span>
              </li>
              <li className="flex gap-2">
                <Phone size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <span>{order.shippingPhone}</span>
              </li>
              <li className="flex gap-2">
                <Truck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <span>
                  {order.shippingZone === 'INSIDE_DHAKA' ? 'Inside Dhaka' : 'Outside Dhaka'} · Delivery time confirmed
                  on our confirmation call.
                </span>
              </li>
            </ul>
          </section>

          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h2 className="text-base font-semibold text-ink">Track this order</h2>
            <p className="mt-1 text-sm text-body">Use your order number and the phone number you ordered with.</p>
            <Link
              href={`/track?number=${encodeURIComponent(order.orderNumber)}`}
              className="mt-3 inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Track order
            </Link>
          </section>

          {!user && (
            <section className="rounded-2xl border border-line bg-surface-muted p-5">
              <h2 className="text-base font-semibold text-ink">Save your details for next time</h2>
              <p className="mt-1 text-sm text-body">Create an account to see all your orders and addresses in one place.</p>
              <Link href="/sign-up?redirect_url=%2Faccount" className="mt-3 inline-flex text-sm font-semibold text-primary hover:underline">
                Create an account →
              </Link>
            </section>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        {user && (
          <Link href="/account/orders" className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover">
            View your orders
          </Link>
        )}
        <Link href="/search" className="inline-flex h-11 items-center rounded-xl border border-line-strong bg-card px-5 text-sm font-semibold text-ink hover:bg-surface-muted">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
