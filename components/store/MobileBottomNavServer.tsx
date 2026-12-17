import { getCurrentUser } from '@/lib/auth';
import { countCurrentCartItems } from '@/lib/cart-session';
import { countWishlistItems } from '@/lib/wishlist';
import { MobileBottomNavClient } from './MobileBottomNav';

/** Server wrapper feeds live badge counts into the mobile bottom navigation. */
export async function MobileBottomNav() {
  const user = await getCurrentUser().catch(() => null);
  const [cartCount, wishlistCount] = await Promise.all([
    countCurrentCartItems(),
    user ? countWishlistItems(user.id) : Promise.resolve(0),
  ]);

  return <MobileBottomNavClient cartCount={cartCount} wishlistCount={wishlistCount} signedIn={Boolean(user)} />;
}
