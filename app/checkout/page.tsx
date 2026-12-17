import type { Metadata } from 'next';
import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { loadCart } from '@/lib/cart';
import { MAX_QUANTITY_PER_LINE, unitPrice } from '@/lib/cart-pricing';
import { CART_COUPON_COOKIE } from '@/lib/cart-session';
import { cookies } from 'next/headers';
import { deliveryCharge } from '@/lib/checkout-pricing';
import { formatBdt, lineTotal } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { PlaceOrderButton } from '@/components/store/PlaceOrderButton';
import { placeOrderAction } from './actions';
import { sslcommerzConfigured } from '@/lib/payments';

const CHECKOUT_ERRORS: Record<string, string> = {
  'empty-cart': 'Your cart is empty.',
  'cart-has-issues': 'Some lines are no longer available or exceed stock. Review your cart.',
  'no-address': 'Choose a saved address or fill in the delivery details.',
  'invalid-coupon': 'That coupon is not valid for this order.',
  'invalid-input': 'Check the delivery details and try again.',
  'payment-unavailable': 'Online payment is not configured yet — please pay cash on delivery.',
  'payment-failed': 'Online payment did not complete. Your order is not confirmed; check /account/orders or reorder with cash on delivery.',
};

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

const ZONE_LABEL = { INSIDE_DHAKA: 'Inside Dhaka', OUTSIDE_DHAKA: 'Outside Dhaka' } as const;

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; buyNow?: string; qty?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in?redirect_url=/checkout');

  const [loadedCart, addresses, { error, buyNow: buyNowParam, qty: qtyParam }] = await Promise.all([
    loadCart(user.id),
    prisma.address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    }),
    searchParams,
  ]);
  const message = error ? CHECKOUT_ERRORS[error] : undefined;
  const idempotencyKey = randomUUID();
  const couponCookie = (await cookies()).get(CART_COUPON_COOKIE)?.value ?? '';

  // Buy Now checks out one variant without touching the saved cart.
  const buyNowQuantity = Math.min(
    MAX_QUANTITY_PER_LINE,
    Math.max(1, Math.trunc(Number(qtyParam ?? 1)) || 1),
  );
  let cart = loadedCart;
  let buyNowVariantId: string | null = null;
  if (buyNowParam) {
    const variant = await prisma.variant.findUnique({
      where: { id: buyNowParam },
      include: {
        product: { select: { id: true, slug: true, title: true, status: true, basePrice: true, images: true } },
      },
    });
    if (variant && variant.product.status === 'ACTIVE') {
      buyNowVariantId = variant.id;
      const unit = unitPrice(variant.product.basePrice, variant.priceDelta);
      const issue = buyNowQuantity > variant.stock ? ('over-stock' as const) : null;
      cart = {
        lines: [
          {
            id: 'buy-now',
            variantId: variant.id,
            productSlug: variant.product.slug,
            title: variant.product.title,
            variantName: variant.name,
            sku: variant.sku,
            image: variant.product.images[0] ?? null,
            quantity: buyNowQuantity,
            unitPrice: unit,
            total: lineTotal(unit, buyNowQuantity),
            stock: variant.stock,
            issue,
          },
        ],
        saved: [],
        subtotal: lineTotal(unit, buyNowQuantity),
        itemCount: buyNowQuantity,
        hasIssues: issue !== null,
      };
    } else {
      cart = { lines: [], saved: [], subtotal: 0, itemCount: 0, hasIssues: false };
    }
  }

  if (cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-center">
        <h1 className="text-2xl font-black">Checkout</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Your cart is empty.</p>
        <Link
          href="/search"
          className="mt-4 inline-block rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
        >
          Browse products
        </Link>
      </div>
    );
  }

  const inputClass =
    'rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2';

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-black">Checkout</h1>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
        Cash on delivery. We confirm by phone before dispatch.
      </p>

      {message && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
        >
          {message}
        </p>
      )}

      {cart.hasIssues && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
        >
          Some cart lines are unavailable or exceed current stock.{' '}
          <Link href="/cart" className="font-bold underline">
            Review your cart
          </Link>{' '}
          before placing the order.
        </p>
      )}

      <form action={placeOrderAction} className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
        <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
        {buyNowVariantId && (
          <>
            <input type="hidden" name="buyNowVariantId" value={buyNowVariantId} />
            <input type="hidden" name="buyNowQuantity" value={buyNowQuantity} />
          </>
        )}
        <div className="space-y-6">
          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-bold">Delivery address</h2>
            {addresses.length > 0 ? (
              <div className="mt-3 space-y-2 text-sm">
                {addresses.map((address, index) => (
                  <label
                    key={address.id}
                    className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 dark:border-slate-700"
                  >
                    <input
                      type="radio"
                      name="addressId"
                      value={address.id}
                      defaultChecked={index === 0}
                      className="mt-1"
                    />
                    <span>
                      <span className="font-bold">
                        {address.recipient}
                        {address.isDefault && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                            Default
                          </span>
                        )}
                      </span>{' '}
                      · {address.phone}
                      <span className="block text-gray-600 dark:text-gray-400">
                        {address.line1}
                        {address.line2 ? `, ${address.line2}` : ''}
                        {address.area ? `, ${address.area}` : ''}, {address.city}
                      </span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {ZONE_LABEL[address.zone]} · delivery {formatBdt(deliveryCharge(address.zone))}
                      </span>
                    </span>
                  </label>
                ))}
                <label className="flex items-start gap-3 rounded-lg border border-dashed border-gray-300 p-3 dark:border-slate-700">
                  <input type="radio" name="addressId" value="" className="mt-1" />
                  <span>
                    <span className="font-bold">Use a new address</span>
                    <span className="block text-gray-600 dark:text-gray-400">
                      Fill the delivery details below.
                    </span>
                  </span>
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Saved address selected on the left wins; choose &ldquo;Use a new address&rdquo;
                  to deliver to the fields below instead.
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                No saved addresses yet — fill the delivery details below.
              </p>
            )}

            <div className="mt-4 grid gap-3 text-sm">
              <p className="font-bold">New delivery details (optional if a saved address is selected)</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1">
                  <span className="font-medium">Recipient</span>
                  <input name="recipient" maxLength={120} className={inputClass} />
                </label>
                <label className="grid gap-1">
                  <span className="font-medium">Phone</span>
                  <input name="phone" inputMode="tel" maxLength={20} className={inputClass} />
                </label>
              </div>
              <label className="grid gap-1">
                <span className="font-medium">Address line 1</span>
                <input name="line1" maxLength={200} className={inputClass} />
              </label>
              <label className="grid gap-1">
                <span className="font-medium">Address line 2 (optional)</span>
                <input name="line2" maxLength={200} className={inputClass} />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="grid gap-1">
                  <span className="font-medium">City</span>
                  <input name="city" maxLength={100} className={inputClass} />
                </label>
                <label className="grid gap-1">
                  <span className="font-medium">Area (optional)</span>
                  <input name="area" maxLength={100} className={inputClass} />
                </label>
                <label className="grid gap-1">
                  <span className="font-medium">Zone</span>
                  <select
                    name="zone"
                    defaultValue="INSIDE_DHAKA"
                    className="rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="INSIDE_DHAKA">Inside Dhaka — {formatBdt(deliveryCharge('INSIDE_DHAKA'))}</option>
                    <option value="OUTSIDE_DHAKA">Outside Dhaka — {formatBdt(deliveryCharge('OUTSIDE_DHAKA'))}</option>
                  </select>
                </label>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-bold">Payment</h2>
            <div className="mt-3 grid gap-2 text-sm">
              <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 dark:border-slate-700">
                <input type="radio" name="paymentMethod" value="COD" defaultChecked className="mt-1" />
                <span><span className="font-bold">Cash on delivery</span><span className="block text-gray-600 dark:text-gray-400">Pay when your order arrives.</span></span>
              </label>
              <label className="flex items-start gap-3 rounded-lg border border-gray-200 p-3 dark:border-slate-700">
                <input type="radio" name="paymentMethod" value="SSLCOMMERZ" disabled={!sslcommerzConfigured()} className="mt-1" />
                <span>
                  <span className="font-bold">Pay online (SSLCommerz)</span>
                  <span className="block text-gray-600 dark:text-gray-400">
                    {sslcommerzConfigured() ? 'Card / mobile banking via SSLCommerz secure page.' : 'Not configured yet — choose cash on delivery.'}
                  </span>
                </span>
              </label>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-bold">Coupon &amp; note</h2>
            <div className="mt-3 grid gap-3 text-sm">
              <label className="grid gap-1">
                <span className="font-medium">Coupon code (optional)</span>
                <input name="couponCode" maxLength={40} defaultValue={couponCookie} className={inputClass} placeholder="Enter coupon code" />
              </label>
              <label className="grid gap-1">
                <span className="font-medium">Order note (optional)</span>
                <textarea name="note" rows={3} maxLength={500} className={inputClass} />
              </label>
            </div>
          </section>
        </div>

        <aside className="rounded-xl border border-gray-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-bold">Order summary</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {cart.lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-3">
                <span>
                  {line.title} <span className="text-gray-500 dark:text-gray-400">× {line.quantity}</span>
                  {line.issue && (
                    <span className="block text-xs font-bold text-red-700 dark:text-red-400">
                      {line.issue === 'unavailable' ? 'Unavailable' : `Only ${line.stock} in stock`}
                    </span>
                  )}
                </span>
                <span className="font-bold">{formatBdt(line.total)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-gray-100 pt-3 text-sm dark:border-slate-800">
            <div className="flex justify-between gap-3">
              <dt className="text-gray-600 dark:text-gray-400">Subtotal</dt>
              <dd className="font-bold">{formatBdt(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-gray-600 dark:text-gray-400">Delivery</dt>
              <dd>By zone above</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-gray-600 dark:text-gray-400">Discount</dt>
              <dd>Applied if coupon is valid</dd>
            </div>
          </dl>
          <PlaceOrderButton disabled={cart.hasIssues} />
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Stock, coupon, and totals are rechecked on the server when you place the order.
          </p>
          <Link
            href={buyNowVariantId ? `/products/${cart.lines[0]?.productSlug ?? ''}` : '/cart'}
            className="mt-2 inline-block text-xs font-semibold text-amber-700 hover:underline dark:text-amber-400"
          >
            {buyNowVariantId ? 'Back to product' : 'Back to cart'}
          </Link>
        </aside>
      </form>
    </div>
  );
}
