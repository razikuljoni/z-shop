import type { Metadata } from 'next';
import { getCatalog, getCategories, getNewArrivals } from '@/lib/catalog';
import { StoreHome } from '@/components/store/StoreHome';
import { getCurrentUser } from '@/lib/auth';
import { wishlistProductIds } from '@/lib/wishlist';
import { feesFromSettings, getStoreSettings } from '@/lib/store-settings';
import { organizationJsonLd } from '@/lib/seo';
import { siteUrl } from '@/lib/site';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Z Shop | Everyday essentials, electronics & home in Bangladesh',
  description: 'Shop electronics, audio, computers, gaming, and home essentials at Z Shop. BDT prices, cash on delivery nationwide, and live order tracking.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Z Shop | Everyday essentials in Bangladesh',
    description: 'BDT prices, cash on delivery nationwide, and live order tracking.',
    url: '/',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Z Shop' }],
  },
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

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      organizationJsonLd(settings),
      {
        '@type': 'WebSite',
        name: settings.storeName || 'Z Shop',
        url: siteUrl(),
        potentialAction: {
          '@type': 'SearchAction',
          target: `${siteUrl()}/search?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <StoreHome
        categories={categories}
        newArrivals={newArrivals}
        deals={deals}
        topRated={topRated}
        wishlistedIds={wishlistedIds}
        deliveryFees={feesFromSettings(settings)}
      />
    </>
  );
}
