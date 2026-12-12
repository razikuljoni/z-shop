import type { Metadata } from 'next';
import { getCategories, getNewArrivals } from '@/lib/catalog';
import { StoreHome } from '@/components/store/StoreHome';
import { getCurrentUser } from '@/lib/auth';
import { wishlistProductIds } from '@/lib/wishlist';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const [categories, newArrivals, user] = await Promise.all([getCategories(), getNewArrivals(8), getCurrentUser()]);
  const wishlistedIds = await wishlistProductIds(user?.id ?? null);

  return <StoreHome categories={categories} newArrivals={newArrivals} wishlistedIds={wishlistedIds} />;
}
