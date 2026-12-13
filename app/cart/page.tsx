import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { loadCart } from '@/lib/cart';
import { MAX_QUANTITY_PER_LINE } from '@/lib/cart-pricing';
import { formatBdt } from '@/lib/money';
import { emptyCart, removeLine, updateLine } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Cart',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGE: Record<string, string> = {
  'out-of-stock': 'That variant is out of stock, so nothing was added.',
  unavailable: 'That product is no longer available.',
};

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in?redirect_url=/cart');

  const [cart, { error }] = await Promise.all([loadCart(user.id), searchParams]);
  const message = error ? ERROR_MESSAGE[error] : undefined;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Your cart</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            {cart.itemCount === 0
              ? 'No items yet.'
              : `${cart.itemCount} item${cart.itemCount === 1 ? '' : 's'} · prices include VAT where applicable`}
          </p>
        </div>
        <Link href="/search" className="text-sm font-semibold text-amber-700 dark:text-amber-400">
          Continue shopping
        </Link>
      </div>

      {message && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
        >
          {message}
        </p>
      )}

      {cart.lines.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-8 text-center">
          <p className="font-bold">Your cart is empty.</p>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Browse the catalog and add a product to see it here.
          </p>
          <Link
            href="/search"
            className="mt-4 inline-block rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            Browse products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <ul className="space-y-3">
            {cart.lines.map((line) => (
              <li
                key={line.id}
                className="rounded-xl border border-gray-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex gap-4">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-gray-50 dark:bg-slate-800">
                    {line.image ? (
                      <Image
                        src={line.image}
                        alt={line.title}
                        fill
                        sizes="80px"
                        className="object-contain p-1"
                      />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center text-2xl font-black text-gray-300 dark:text-slate-600">
                        {line.title.charAt(0)}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${line.productSlug}`}
                      className="font-bold hover:underline"
                    >
                      {line.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                      {line.variantName} · SKU <span className="font-mono">{line.sku}</span>
                    </p>
                    <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
                      {formatBdt(line.unitPrice)} each
                    </p>
                    {line.issue === 'unavailable' && (
                      <p className="mt-1 text-xs font-bold text-red-700 dark:text-red-400">
                        No longer available — remove this line to continue.
                      </p>
                    )}
                    {line.issue === 'over-stock' && (
                      <p className="mt-1 text-xs font-bold text-amber-700 dark:text-amber-400">
                        Only {line.stock} left. Lower the quantity to continue.
                      </p>
                    )}
                  </div>

                  <p className="shrink-0 font-black">{formatBdt(line.total)}</p>
                </div>

                <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-gray-100 pt-3 dark:border-slate-800">
                  <form action={updateLine} className="flex items-end gap-2">
                    <input type="hidden" name="itemId" value={line.id} />
                    <label className="grid gap-1 text-xs font-bold">
                      Quantity
                      <input
                        type="number"
                        name="quantity"
                        min={1}
                        max={Math.max(1, Math.min(line.stock, MAX_QUANTITY_PER_LINE))}
                        defaultValue={line.quantity}
                        className="w-20 rounded-lg border border-gray-300 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
                      />
                    </label>
                    <button
                      type="submit"
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold hover:border-amber-400 dark:border-slate-700"
                    >
                      Update
                    </button>
                  </form>

                  <form action={removeLine}>
                    <input type="hidden" name="itemId" value={line.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-400 dark:border-red-900 dark:text-red-400"
                    >
                      Remove
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>

          <aside className="rounded-xl border border-gray-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-bold">Summary</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-gray-600 dark:text-gray-400">Subtotal</dt>
                <dd className="font-bold">{formatBdt(cart.subtotal)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-gray-600 dark:text-gray-400">Delivery</dt>
                <dd className="text-gray-600 dark:text-gray-400">Calculated at checkout</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-gray-100 pt-2 dark:border-slate-800">
                <dt className="font-bold">Total</dt>
                <dd className="font-black">{formatBdt(cart.subtotal)}</dd>
              </div>
            </dl>

            {cart.hasIssues ? (
              <button
                type="button"
                disabled
                className="mt-4 w-full cursor-not-allowed rounded-lg bg-gray-200 px-4 py-2.5 text-sm font-bold text-gray-500 dark:bg-slate-800 dark:text-gray-400"
              >
                Fix cart lines to continue
              </button>
            ) : (
              <Link
                href="/checkout"
                className="mt-4 block w-full rounded-lg bg-amber-400 px-4 py-2.5 text-center text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Go to checkout
              </Link>
            )}
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              Cash on delivery. Totals are recalculated on the server from the live catalog.
            </p>

            <form action={emptyCart} className="mt-4">
              <button
                type="submit"
                className="text-xs font-semibold text-red-700 hover:underline dark:text-red-400"
              >
                Clear cart
              </button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
