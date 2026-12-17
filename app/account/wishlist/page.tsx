import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ShoppingCart, Trash2 } from 'lucide-react';
import { requireAccountUser } from '@/lib/auth';
import { loadWishlist } from '@/lib/wishlist';
import { formatPrice } from '@/lib/money';
import { moveWishlistItemToCartAction, removeWishlistAction } from '@/app/wishlist/actions';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Wishlist',
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  'out-of-stock': 'That item is out of stock right now. It stays in your wishlist.',
  unavailable: 'That item is no longer available.',
};

export default async function WishlistPage({
  searchParams,
}: {
  searchParams: Promise<{ moved?: string; error?: string }>;
}) {
  const user = await requireAccountUser('/account/wishlist');
  const [{ moved, error }, entries] = await Promise.all([searchParams, loadWishlist(user.id)]);
  const inStock = entries.filter((entry) => entry.available && entry.inStock);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-ink">Wishlist</h2>
        {entries.length > 0 && (
          <p className="text-sm text-muted">
            {entries.length} saved · {inStock.length} available
          </p>
        )}
      </div>
      {moved === '1' && (
        <p role="status" className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">
          Item moved to your cart.{' '}
          <Link href="/cart" className="font-semibold underline">View cart</Link>
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          {ERRORS[error] ?? 'That action could not be completed.'}
        </p>
      )}

      {entries.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-card p-8 text-center text-sm text-muted">
          <p className="font-medium text-ink">Nothing saved yet.</p>
          <p className="mt-1">Tap the heart on any product to keep it here.</p>
          <Link href="/search" className={buttonVariants({ variant: 'primary', size: 'md', className: 'mt-4' })}>
            Browse products
          </Link>
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {entries.map((entry) => {
            const buyable = entry.available && entry.inStock;
            const discount =
              entry.compareAtPrice && entry.compareAtPrice > entry.price
                ? Math.round(((entry.compareAtPrice - entry.price) / entry.compareAtPrice) * 100)
                : 0;
            return (
              <li
                key={entry.productId}
                className="flex flex-col overflow-hidden rounded-xl border border-line bg-card shadow-soft"
              >
                <Link href={`/products/${entry.slug}`} className="flex flex-1 flex-col">
                  <div className="relative aspect-square overflow-hidden bg-surface-muted">
                    {entry.image ? (
                      <Image
                        src={entry.image}
                        alt={entry.title}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className={`object-cover ${buyable ? '' : 'opacity-60 grayscale'}`}
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-line-strong">
                        {entry.title.charAt(0)}
                      </div>
                    )}
                    {!buyable && (
                      <span className="absolute left-2 top-2 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">
                        {entry.available ? 'Out of stock' : 'Unavailable'}
                      </span>
                    )}
                    {discount > 0 && buyable && (
                      <span className="absolute left-2 top-2 rounded-full bg-danger px-2 py-0.5 text-[11px] font-semibold text-white">
                        -{discount}%
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3">
                    <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted">
                      {entry.brand ?? entry.categoryName}
                    </p>
                    <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{entry.title}</h3>
                    <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
                      <span className="text-base font-bold tabular-nums text-ink">{formatPrice(entry.price)}</span>
                      {entry.compareAtPrice && entry.compareAtPrice > entry.price && (
                        <span className="text-xs text-muted line-through tabular-nums">
                          {formatPrice(entry.compareAtPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
                <div className="grid gap-2 p-3 pt-0">
                  <form action={moveWishlistItemToCartAction}>
                    <input type="hidden" name="productId" value={entry.productId} />
                    <button
                      type="submit"
                      disabled={!buyable}
                      className={buttonVariants({ variant: 'primary', size: 'md', className: 'w-full' })}
                    >
                      <ShoppingCart size={16} aria-hidden="true" /> Move to cart
                    </button>
                  </form>
                  <form action={removeWishlistAction}>
                    <input type="hidden" name="productId" value={entry.productId} />
                    <button
                      type="submit"
                      className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'w-full' })}
                    >
                      <Trash2 size={15} aria-hidden="true" /> Remove
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
