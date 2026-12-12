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
      className="flex items-center gap-1 px-2 py-1.5 rounded border border-transparent hover:border-amber-400 transition-colors"
      aria-label={count === 1 ? 'Cart, 1 item' : `Cart, ${count} items`}
    >
      <span className="relative">
        <ShoppingCart size={23} className="text-white" />
        <span className="absolute -top-1.5 -right-2 bg-amber-400 text-slate-950 font-black text-xs px-1.5 rounded-full min-w-[18px] text-center">
          {count}
        </span>
      </span>
      <span className="hidden sm:inline font-bold text-sm text-white">Cart</span>
    </Link>
  );
}
