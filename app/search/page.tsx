import type { Metadata } from 'next';
import { getCatalog, getCategories } from '@/lib/catalog';
import { parseCatalogQuery, type RawSearchParams } from '@/lib/catalog-params';
import { CatalogView } from '@/components/store/CatalogView';
import { getCurrentUser } from '@/lib/auth';
import { wishlistProductIds } from '@/lib/wishlist';
import { pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

type SearchPageProps = {
  searchParams: Promise<RawSearchParams>;
};

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const query = parseCatalogQuery(await searchParams);
  if (!query.q) {
    return pageMetadata({
      title: 'All products',
      description: 'Browse every product in the Z Shop catalog.',
      path: '/search',
    });
  }
  return pageMetadata({
    title: `Search: ${query.q}`,
    description: `Search results for ${query.q} at Z Shop.`,
    path: '/search',
    noIndex: true,
  });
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
