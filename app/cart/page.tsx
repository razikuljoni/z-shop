import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, ShoppingCart, Trash2, Truck } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { CART_COUPON_COOKIE, loadCurrentCart } from '@/lib/cart-session';
import { MAX_QUANTITY_PER_LINE } from '@/lib/cart-pricing';
import { couponDiscount, couponEligibility } from '@/lib/checkout-pricing';
import { formatPrice } from '@/lib/money';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import {
  applyCoupon,
  emptyCart,
  moveLineToCart,
  removeCoupon,
  removeLine,
  removeSavedLine,
  saveLine,
  updateLine,
} from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Cart',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGE: Record<string, string> = {
  'out-of-stock': 'That variant is out of stock, so nothing was added.',
  unavailable: 'That product is no longer available.',
  'not-found': 'That cart item no longer exists.',
};

const COUPON_ERROR_MESSAGE: Record<string, string> = {
  empty: 'Enter a coupon code.',
  invalid: 'That coupon code is not valid.',
  inactive: 'That coupon is not active.',
  expired: 'That coupon has expired.',
  exhausted: 'That coupon has reached its usage limit.',
  'min-subtotal': 'Your order does not meet this coupon’s minimum spend.',
};

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; couponError?: string; coupon?: string; saved?: string; reordered?: string; skipped?: string }>;
}) {
  const [{ error, couponError, coupon: couponNotice, saved, reordered, skipped }, cart, user, cookieStore] = await Promise.all([
    searchParams,
    loadCurrentCart(),
    getCurrentUser(),
    cookies(),
  ]);

  const message = error ? ERROR_MESSAGE[error] : undefined;
  const couponErrorMessage = couponError ? COUPON_ERROR_MESSAGE[couponError] ?? 'Coupon could not be applied.' : undefined;

  const couponCode = cookieStore.get(CART_COUPON_COOKIE)?.value?.toUpperCase();
  const coupon = couponCode
    ? await prisma.coupon.findUnique({
        where: { code: couponCode },
        select: {
          code: true,
          isActive: true,
          expiresAt: true,
          minSubtotal: true,
          maxUses: true,
          usedCount: true,
          discountType: true,
          value: true,
        },
      })
    : null;
  const appliedCoupon = coupon && couponEligibility(coupon, cart.subtotal, new Date()) ? coupon : null;
  const discount = appliedCoupon ? couponDiscount(appliedCoupon, cart.subtotal) : 0;
  const total = cart.subtotal - discount;

  return (
    <div className="container-page px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold leading-tight text-ink sm:text-[32px]">Your cart</h1>
          <p className="mt-1 text-sm text-muted tabular-nums">
            {cart.itemCount === 0
              ? 'No items yet.'
              : `${cart.itemCount} ${cart.itemCount === 1 ? 'item' : 'items'} in your cart`}
          </p>
        </div>
        <Link href="/search" className="text-sm font-semibold text-primary hover:text-primary-hover">
          Continue shopping
        </Link>
      </div>

      {message && (
        <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {message}
        </p>
      )}
      {couponErrorMessage && (
        <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {couponErrorMessage}
        </p>
      )}
      {saved && (
        <p role="status" className="mt-4 rounded-lg border border-line bg-success-soft px-3 py-2 text-sm font-medium text-success">
          Item saved for later.
        </p>
      )}
      {reordered && (
        <p role="status" className="mt-4 rounded-lg border border-line bg-success-soft px-3 py-2 text-sm font-medium text-success">
          Added {Number(reordered) || 0} item(s) from your previous order to the cart
          {Number(skipped) > 0 ? `. ${Number(skipped)} item(s) were unavailable and skipped.` : '.'}
        </p>
      )}
      {couponNotice === 'applied' && appliedCoupon && (
        <p role="status" className="mt-4 rounded-lg border border-line bg-success-soft px-3 py-2 text-sm font-medium text-success">
          Coupon {appliedCoupon.code} applied.
        </p>
      )}

      {cart.lines.length === 0 && cart.saved.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-card px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-muted text-muted">
            <ShoppingCart size={26} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-bold text-ink">Your cart is empty</h2>
          <p className="mt-1 max-w-sm text-sm text-body">
            Browse the catalog and add a product to see it here.
          </p>
          <Link
            href="/search"
            className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Browse products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-6">
            {cart.lines.length > 0 && (
              <ul className="space-y-3">
                {cart.lines.map((line) => {
                  const maxQuantity = Math.max(1, Math.min(line.stock, MAX_QUANTITY_PER_LINE));
                  return (
                    <li key={line.id} className="rounded-2xl border border-line bg-card p-4 shadow-soft">
                      <div className="flex gap-4">
                        <Link
                          href={`/products/${line.productSlug}`}
                          className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-muted"
                        >
                          {line.image ? (
                            <Image src={line.image} alt={line.title} fill sizes="96px" className="object-cover" />
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold text-line-strong">
                              {line.title.charAt(0)}
                            </span>
                          )}
                        </Link>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <Link
                                href={`/products/${line.productSlug}`}
                                className="line-clamp-2 text-[15px] font-semibold text-ink hover:text-primary"
                              >
                                {line.title}
                              </Link>
                              <p className="mt-0.5 text-xs text-muted">{line.variantName}</p>
                              <p className="mt-1 text-sm text-body tabular-nums">{formatPrice(line.unitPrice)} each</p>
                            </div>
                            <p className="shrink-0 text-base font-bold tabular-nums text-ink">{formatPrice(line.total)}</p>
                          </div>

                          {line.issue === 'unavailable' && (
                            <p className="mt-1.5 text-xs font-semibold text-danger">
                              No longer available — remove this line to continue.
                            </p>
                          )}
                          {line.issue === 'over-stock' && (
                            <p className="mt-1.5 text-xs font-semibold text-warning">
                              Only {line.stock} left. Lower the quantity to continue.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                        <div className="flex items-center gap-1">
                          <form action={updateLine}>
                            <input type="hidden" name="itemId" value={line.id} />
                            <input type="hidden" name="quantity" value={Math.max(0, line.quantity - 1)} />
                            <button
                              type="submit"
                              aria-label={`Decrease quantity of ${line.title}`}
                              disabled={line.quantity <= 1}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-line-strong bg-card text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Minus size={16} aria-hidden="true" />
                            </button>
                          </form>
                          <output
                            aria-label={`Quantity of ${line.title}`}
                            className="flex h-11 min-w-11 items-center justify-center px-2 text-sm font-semibold tabular-nums text-ink"
                          >
                            {line.quantity}
                          </output>
                          <form action={updateLine}>
                            <input type="hidden" name="itemId" value={line.id} />
                            <input type="hidden" name="quantity" value={line.quantity + 1} />
                            <button
                              type="submit"
                              aria-label={`Increase quantity of ${line.title}`}
                              disabled={line.quantity >= maxQuantity || line.issue !== null}
                              className="flex h-11 w-11 items-center justify-center rounded-lg border border-line-strong bg-card text-ink hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Plus size={16} aria-hidden="true" />
                            </button>
                          </form>
                        </div>

                        <div className="flex items-center gap-2">
                          <form action={saveLine}>
                            <input type="hidden" name="itemId" value={line.id} />
                            <button
                              type="submit"
                              className="inline-flex h-11 items-center rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary-soft"
                            >
                              Save for later
                            </button>
                          </form>
                          <form action={removeLine}>
                            <input type="hidden" name="itemId" value={line.id} />
                            <button
                              type="submit"
                              className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-danger hover:bg-danger-soft"
                            >
                              <Trash2 size={16} aria-hidden="true" /> Remove
                            </button>
                          </form>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {cart.saved.length > 0 && (
              <section aria-labelledby="saved-heading">
                <h2 id="saved-heading" className="text-lg font-bold text-ink">
                  Saved for later ({cart.saved.length})
                </h2>
                <ul className="mt-3 space-y-3">
                  {cart.saved.map((line) => (
                    <li key={line.id} className="rounded-2xl border border-line bg-card p-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <Link
                          href={`/products/${line.productSlug}`}
                          className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-muted"
                        >
                          {line.image ? (
                            <Image src={line.image} alt={line.title} fill sizes="64px" className="object-cover" />
                          ) : (
                            <span className="absolute inset-0 flex items-center justify-center text-xl font-bold text-line-strong">
                              {line.title.charAt(0)}
                            </span>
                          )}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/products/${line.productSlug}`}
                            className="line-clamp-1 text-sm font-semibold text-ink hover:text-primary"
                          >
                            {line.title}
                          </Link>
                          <p className="text-xs text-muted">
                            {line.variantName} · {formatPrice(line.unitPrice)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <form action={moveLineToCart}>
                            <input type="hidden" name="itemId" value={line.id} />
                            <button
                              type="submit"
                              className="inline-flex h-11 items-center rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
                            >
                              Move to cart
                            </button>
                          </form>
                          <form action={removeSavedLine}>
                            <input type="hidden" name="itemId" value={line.id} />
                            <button
                              type="submit"
                              aria-label={`Remove ${line.title} from saved items`}
                              className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-danger-soft hover:text-danger"
                            >
                              <Trash2 size={17} aria-hidden="true" />
                            </button>
                          </form>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24">
            <section className="rounded-2xl border border-line bg-card p-5 shadow-soft" aria-labelledby="summary-heading">
              <h2 id="summary-heading" className="text-lg font-bold text-ink">
                Order summary
              </h2>

              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-body">Subtotal</dt>
                  <dd className="font-semibold tabular-nums text-ink">{formatPrice(cart.subtotal)}</dd>
                </div>
                {appliedCoupon && (
                  <div className="flex justify-between gap-3 text-success">
                    <dt>Discount ({appliedCoupon.code})</dt>
                    <dd className="font-semibold tabular-nums">−{formatPrice(discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-body">Delivery</dt>
                  <dd className="text-right text-xs text-muted">Calculated at checkout by delivery zone</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-line pt-3">
                  <dt className="text-base font-bold text-ink">Total</dt>
                  <dd className="text-base font-bold tabular-nums text-ink">{formatPrice(total)}</dd>
                </div>
              </dl>

              <div className="mt-4 border-t border-line pt-4">
                {appliedCoupon ? (
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-success-soft px-3 py-2">
                    <span className="text-sm font-semibold text-success">Coupon {appliedCoupon.code} applied</span>
                    <form action={removeCoupon}>
                      <button type="submit" className="text-sm font-semibold text-danger hover:underline">
                        Remove
                      </button>
                    </form>
                  </div>
                ) : (
                  <form action={applyCoupon} className="flex gap-2">
                    <label htmlFor="cart-coupon" className="sr-only">
                      Coupon code
                    </label>
                    <input
                      id="cart-coupon"
                      name="couponCode"
                      maxLength={40}
                      placeholder="Enter coupon code"
                      aria-invalid={Boolean(couponErrorMessage)}
                      aria-describedby={couponErrorMessage ? 'cart-coupon-error' : undefined}
                      className="h-11 min-w-0 flex-1 rounded-lg border border-line-strong bg-card px-3 text-base text-ink placeholder:text-muted focus-visible:border-primary sm:text-sm"
                    />
                    <button
                      type="submit"
                      className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
                    >
                      Apply
                    </button>
                  </form>
                )}
                {couponErrorMessage && (
                  <p id="cart-coupon-error" className="mt-1.5 text-xs font-medium text-danger">
                    {couponErrorMessage}
                  </p>
                )}
              </div>

              {cart.lines.length > 0 &&
                (cart.hasIssues ? (
                  <button
                    type="button"
                    disabled
                    className="mt-4 flex h-12 w-full cursor-not-allowed items-center justify-center rounded-xl bg-surface-muted text-sm font-semibold text-muted"
                  >
                    Fix cart issues to continue
                  </button>
                ) : (
                  <Link
                    href="/checkout"
                    className="mt-4 flex h-12 w-full items-center justify-center rounded-xl bg-primary text-[15px] font-semibold text-white hover:bg-primary-hover"
                  >
                    Proceed to checkout
                  </Link>
                ))}

              <p className="mt-2.5 flex items-start gap-1.5 text-xs text-muted">
                <Truck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                {user
                  ? 'Cash on delivery available nationwide. Prices are confirmed on the server.'
                  : 'Sign in at checkout to place your order. Your cart is saved and merges when you sign in.'}
              </p>

              {cart.lines.length > 0 && (
                <form action={emptyCart} className="mt-4">
                  <button type="submit" className="text-xs font-semibold text-danger hover:underline">
                    Clear cart
                  </button>
                </form>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
