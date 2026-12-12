import Link from 'next/link';
import { Heart } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { countWishlistItems } from '@/lib/wishlist';

/** Server-rendered so the badge always reflects the database wishlist. */
export async function WishlistLink() {
  const user = await getCurrentUser();
  const count = user ? await countWishlistItems(user.id) : 0;

  return (
    <Link
      href="/account/wishlist"
      className="flex items-center gap-1 px-2 py-1.5 rounded border border-transparent hover:border-amber-400 transition-colors"
      aria-label={count === 1 ? 'Wishlist, 1 item' : `Wishlist, ${count} items`}
    >
      <span className="relative">
        <Heart size={23} className="text-white" />
        <span className="absolute -top-1.5 -right-2 bg-amber-400 text-slate-950 font-black text-xs px-1.5 rounded-full min-w-[18px] text-center">
          {count}
        </span>
      </span>
      <span className="hidden sm:inline font-bold text-sm text-white">Wishlist</span>
    </Link>
  );
}
