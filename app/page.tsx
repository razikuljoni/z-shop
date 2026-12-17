import type { Metadata } from 'next';
import { getCatalog, getCategories, getNewArrivals } from '@/lib/catalog';
import { StoreHome } from '@/components/store/StoreHome';
import { getCurrentUser } from '@/lib/auth';
import { wishlistProductIds } from '@/lib/wishlist';
import { feesFromSettings, getStoreSettings } from '@/lib/store-settings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const baseQuery = { q: '', inStock: false, page: 1 } as const;
  const [categories, newArrivals, dealsResult, topRatedResult, user, settings] = await Promise.all([
    getCategories(),
    getNewArrivals(8),
    getCatalog({ ...baseQuery, offers: true, sort: 'relevance' }),
    getCatalog({ ...baseQuery, sort: 'rating' }),
    getCurrentUser(),
    getStoreSettings(),
  ]);
  const wishlistedIds = await wishlistProductIds(user?.id ?? null);
  const deals = dealsResult.products.slice(0, 8);
  const topRated = topRatedResult.products.filter((product) => product.reviewCount > 0).slice(0, 4);

  return (
    <StoreHome
      categories={categories}
      newArrivals={newArrivals}
      deals={deals}
      topRated={topRated}
      wishlistedIds={wishlistedIds}
      deliveryFees={feesFromSettings(settings)}
    />
  );
}
