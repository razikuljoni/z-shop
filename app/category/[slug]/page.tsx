import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCatalog, getCategoryBySlug } from '@/lib/catalog';
import { parseCatalogQuery, type RawSearchParams } from '@/lib/catalog-params';
import { CatalogView } from '@/components/store/CatalogView';
import { getCurrentUser } from '@/lib/auth';
import { wishlistProductIds } from '@/lib/wishlist';
import { siteUrl } from '@/lib/site';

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
      url: `/category/${category.slug}`,
      siteName: 'Z Shop',
      locale: 'en_BD',
      images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: category.name }],
    },
    twitter: {
      card: 'summary_large_image',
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

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl() },
      { '@type': 'ListItem', position: 2, name: category.name, item: `${siteUrl()}/category/${category.slug}` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd).replace(/</g, '\\u003c') }}
      />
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
    </>
  );
}
