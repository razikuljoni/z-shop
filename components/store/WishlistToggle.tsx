import { Heart } from 'lucide-react';
import { toggleWishlistAction } from '@/app/wishlist/actions';

/**
 * Wishlist toggle form (server-rendered). Icon-only for cards (absolute
 * overlay), labelled for the product page. Signed-out submits go to sign-in
 * via the action and return here afterwards.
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
  return (
    <form action={toggleWishlistAction}>
      <input type="hidden" name="productId" value={productId} />
      {variant === 'icon' ? (
        <button
          type="submit"
          aria-label={label}
          title={label}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 shadow-sm border border-gray-200 hover:border-amber-400 dark:bg-slate-800/90 dark:border-slate-700"
        >
          <Heart size={16} className={wishlisted ? 'fill-red-500 text-red-500' : 'text-gray-500 dark:text-gray-300'} />
        </button>
      ) : (
        <button
          type="submit"
          aria-label={label}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 dark:border-slate-700 px-3 py-1.5 text-sm font-semibold hover:border-amber-400"
        >
          <Heart size={16} className={wishlisted ? 'fill-red-500 text-red-500' : 'text-gray-500 dark:text-gray-300'} />
          {label}
        </button>
      )}
    </form>
  );
}
