import { getCurrentUser } from '@/lib/auth';
import { countCartItems } from '@/lib/cart';
import { countWishlistItems } from '@/lib/wishlist';
import { MobileBottomNavClient } from './MobileBottomNav';

/** Server wrapper feeds live badge counts into the mobile bottom navigation. */
export async function MobileBottomNav() {
  const user = await getCurrentUser().catch(() => null);
  const [cartCount, wishlistCount] = user
    ? await Promise.all([countCartItems(user.id), countWishlistItems(user.id)])
    : [0, 0];

  return <MobileBottomNavClient cartCount={cartCount} wishlistCount={wishlistCount} signedIn={Boolean(user)} />;
}
