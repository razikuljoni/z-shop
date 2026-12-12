import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { formatBdt } from '@/lib/money';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order placed',
  robots: { index: false, follow: false },
};

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ number?: string }>;
}) {
  const user = await requireAccountUser();
  const { number } = await searchParams;
  if (!number) notFound();

  const order = await prisma.order.findFirst({
    where: { orderNumber: number, userId: user.id },
    include: { items: true },
  });
  if (!order) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-black">Order placed</h1>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
        Order <span className="font-mono font-bold">{order.orderNumber}</span> ·{' '}
        {order.paymentMethod === 'SSLCOMMERZ'
          ? order.paymentStatus === 'PAID'
            ? 'Paid online (SSLCommerz) · Pending confirmation'
            : 'Online payment pending — your order is not confirmed until payment completes.'
          : 'Cash on delivery · Pending confirmation'}{' '}
        {order.paymentMethod !== 'SSLCOMMERZ' && (
          <>
            We will call <span className="font-bold">{order.shippingPhone}</span> to confirm before dispatch — no
            payment is taken now.
          </>
        )}
      </p>

      <section className="mt-6 rounded-xl border border-gray-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="font-bold">Items</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3">
              <span>
                {item.title} <span className="text-gray-500 dark:text-gray-400">({item.variantName}) × {item.quantity}</span>
              </span>
              <span className="font-bold">{formatBdt(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-sm dark:border-slate-800">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBdt(order.subtotal)}</dd></div>
          {order.discount > 0 && (
            <div className="flex justify-between"><dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt><dd>−{formatBdt(order.discount)}</dd></div>
          )}
          <div className="flex justify-between"><dt>Delivery</dt><dd>{formatBdt(order.deliveryCharge)}</dd></div>
          <div className="flex justify-between font-black"><dt>Total to pay</dt><dd>{formatBdt(order.total)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          Deliver to {order.shippingName}, {order.shippingAddress}, {order.shippingCity}.
        </p>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/account/orders" className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300">
          View your orders
        </Link>
        <Link href="/search" className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-bold hover:border-amber-400 dark:border-slate-700">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
