import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCatalog, getCategoryBySlug } from '@/lib/catalog';
import { parseCatalogQuery, type RawSearchParams } from '@/lib/catalog-params';
import { CatalogView } from '@/components/store/CatalogView';
import { getCurrentUser } from '@/lib/auth';
import { wishlistProductIds } from '@/lib/wishlist';

export const dynamic = 'force-dynamic';

type CategoryPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
};

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: 'Category not found' };

  return {
    title: category.name,
    description:
      category.description ??
      `Shop ${category.name} at Z Shop. Shop by category with cash on delivery nationwide.`,
    alternates: { canonical: `/category/${category.slug}` },
    openGraph: {
      title: `${category.name} | Z Shop`,
      description: category.description ?? `Shop ${category.name} at Z Shop.`,
    },
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const query = parseCatalogQuery(await searchParams, { category: slug });
  const [result, user] = await Promise.all([getCatalog(query), getCurrentUser()]);
  const wishlistedIds = await wishlistProductIds(user?.id ?? null);

  return (
    <CatalogView
      basePath={`/category/${slug}`}
      query={query}
      result={result}
      heading={category.name}
      description={
        category.description ??
        `Browse ${category.name.toLowerCase()} at Z Shop with cash on delivery nationwide.`
      }
      showCategories={false}
      wishlistedIds={wishlistedIds}
    />
  );
}
