import type { Metadata } from 'next';
import { getCatalog, getCategories } from '@/lib/catalog';
import { parseCatalogQuery, type RawSearchParams } from '@/lib/catalog-params';
import { CatalogView } from '@/components/store/CatalogView';
import { getCurrentUser } from '@/lib/auth';
import { wishlistProductIds } from '@/lib/wishlist';

export const dynamic = 'force-dynamic';

type SearchPageProps = {
  searchParams: Promise<RawSearchParams>;
};

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const query = parseCatalogQuery(await searchParams);
  if (!query.q) return { alternates: { canonical: '/search' } };
  return {
    title: `Search: ${query.q}`,
    // Filtered search result pages should not compete with real category/product pages.
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const query = parseCatalogQuery(await searchParams);
  const [result, user, categories] = await Promise.all([getCatalog(query), getCurrentUser(), getCategories()]);
  const wishlistedIds = await wishlistProductIds(user?.id ?? null);

  return (
    <CatalogView
      basePath="/search"
      query={query}
      result={result}
      heading={query.q ? `Results for “${query.q}”` : 'All products'}
      description="Search the catalog by product name, brand, or category."
      wishlistedIds={wishlistedIds}
      suggestedCategories={categories.slice(0, 6).map((category) => ({ name: category.name, slug: category.slug }))}
    />
  );
}
