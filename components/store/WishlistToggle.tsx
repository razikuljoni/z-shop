'use client';

import { Heart } from 'lucide-react';
import { toggleWishlistAction } from '@/app/wishlist/actions';

/**
 * Wishlist toggle form (server-rendered). Signed-out submits are handled by the
 * action which redirects to sign-in and back; the heart is a 44px hit target.
 */
export function WishlistToggle({
  productId,
  wishlisted,
  variant = 'icon',
}: {
  productId: string;
  wishlisted: boolean;
  variant?: 'icon' | 'labeled';
}) {
  const label = wishlisted ? 'Remove from wishlist' : 'Add to wishlist';
  if (variant === 'labeled') {
    return (
      <form action={toggleWishlistAction}>
        <input type="hidden" name="productId" value={productId} />
        <button
          type="submit"
          aria-label={label}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          <Heart size={17} className={wishlisted ? 'fill-danger text-danger' : 'text-body'} aria-hidden="true" />
          {label}
        </button>
      </form>
    );
  }

  return (
    <form action={toggleWishlistAction}>
      <input type="hidden" name="productId" value={productId} />
      <button
        type="submit"
        aria-label={label}
        title={label}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card/95 shadow-soft transition-colors hover:border-line-strong"
      >
        <Heart
          size={19}
          className={wishlisted ? 'fill-danger text-danger' : 'text-body'}
          aria-hidden="true"
        />
      </button>
    </form>
  );
}
