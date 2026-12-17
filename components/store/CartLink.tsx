import Link from 'next/link';
import { ShoppingCart } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { countCartItems } from '@/lib/cart';

/** Server-rendered so the badge always reflects the database cart. */
export async function CartLink() {
  const user = await getCurrentUser();
  const count = user ? await countCartItems(user.id) : 0;

  return (
    <Link
      href="/cart"
      className="flex h-11 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-white hover:bg-white/10"
      aria-label={count === 1 ? 'Cart, 1 item' : `Cart, ${count} items`}
    >
      <span className="relative">
        <ShoppingCart size={21} aria-hidden="true" />
        {count > 0 && (
          <span className="absolute -right-2 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-marigold px-1 text-[11px] font-semibold leading-4 text-ink">
            {count}
          </span>
        )}
      </span>
      <span className="hidden xl:inline">Cart</span>
    </Link>
  );
}
