import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Truck, RotateCcw, ShieldCheck } from 'lucide-react';
import { getProductDetail } from '@/lib/catalog';
import { getCurrentUser } from '@/lib/auth';
import { findReviewableItemId } from '@/lib/reviews';
import { siteUrl } from '@/lib/site';
import { ProductGallery } from '@/components/store/ProductGallery';
import { VariantPicker } from '@/components/store/VariantPicker';
import { RatingStars, ReviewSection } from '@/components/store/ReviewSection';
import { WishlistToggle } from '@/components/store/WishlistToggle';
import { wishlistProductIds } from '@/lib/wishlist';

export const dynamic = 'force-dynamic';

type ProductPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ reviewError?: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductDetail(slug);
  if (!product) return { title: 'Product not found' };

  const description = product.description.slice(0, 160);
  return {
    title: product.title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.title,
      description,
      type: 'website',
      images: product.images.slice(0, 1),
    },
  };
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const [{ reviewError }, product, user] = await Promise.all([
    searchParams,
    getProductDetail(slug),
    getCurrentUser(),
  ]);
  if (!product) notFound();

  const reviewErrorMessage =
    reviewError === 'not-eligible'
      ? 'Reviews can only be left on items from your delivered orders.'
      : reviewError === 'already-reviewed'
        ? 'You have already reviewed this item.'
        : reviewError
          ? 'Check your rating and review text, then try again.'
          : undefined;

  const reviewOrderItemId = user ? await findReviewableItemId(user.id, product.id) : null;
  const wishlisted = user ? (await wishlistProductIds(user.id)).has(product.id) : false;

  const lowestPrice =
    product.variants.length > 0 ? Math.min(...product.variants.map((variant) => variant.price)) : product.price;
  const inStock = product.variants.some((variant) => variant.stock > 0);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    image: product.images,
    sku: product.variants[0]?.sku,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'BDT',
      price: (lowestPrice / 100).toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${siteUrl()}/products/${product.slug}`,
    },
    // Only emitted when real verified reviews exist; never invented.
    ...(product.reviewCount > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: product.rating.toFixed(1),
            reviewCount: product.reviewCount,
          },
        }
      : {}),
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6 space-y-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <nav aria-label="Breadcrumb" className="text-xs text-gray-500 dark:text-gray-400">
        <Link href="/" className="hover:underline">
          Home
        </Link>{' '}
        /{' '}
        <Link href={`/category/${product.categorySlug}`} className="hover:underline">
          {product.categoryName}
        </Link>{' '}
        / <span className="text-gray-700 dark:text-gray-200">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ProductGallery images={product.images} title={product.title} />

        <div className="space-y-5">
          <div className="space-y-2">
            <Link
              href={`/category/${product.categorySlug}`}
              className="text-xs font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400 hover:underline"
            >
              {product.categoryName}
            </Link>
            <h1 className="text-2xl sm:text-3xl font-black leading-tight text-gray-900 dark:text-white">
              {product.title}
            </h1>
            {product.brand && (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Brand: <span className="font-bold">{product.brand}</span>
              </p>
            )}
            <div className="flex items-center gap-2 text-sm">
              <RatingStars rating={product.rating} />
              {product.reviewCount > 0 ? (
                <a href="#reviews" className="text-amber-600 dark:text-amber-400 font-bold hover:underline">
                  {product.rating.toFixed(1)} · {product.reviewCount}{' '}
                  {product.reviewCount === 1 ? 'review' : 'reviews'}
                </a>
              ) : (
                <a href="#reviews" className="text-gray-500 dark:text-gray-400 hover:underline">
                  No reviews yet
                </a>
              )}
            </div>
          </div>

          <VariantPicker
            variants={product.variants}
            compareAtPrice={product.compareAtPrice}
            signedIn={Boolean(user)}
          />
          <div className="mt-3">
            <WishlistToggle productId={product.id} wishlisted={wishlisted} variant="labeled" />
          </div>

          <ul className="space-y-2 text-sm text-gray-700 dark:text-gray-200">
            <li className="flex items-center gap-2">
              <Truck size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
              Delivery inside and outside Dhaka; charge calculated at checkout.
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
              Reviews come only from delivered orders.
            </li>
            <li className="flex items-center gap-2">
              <RotateCcw size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
              Returns can be requested after delivery.
            </li>
          </ul>

          {product.features.length > 0 && (
            <section>
              <h2 className="font-bold text-gray-900 dark:text-white mb-1.5">Highlights</h2>
              <ul className="list-disc pl-5 space-y-1 text-sm text-gray-700 dark:text-gray-200">
                {product.features.slice(0, 6).map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-lg font-black text-gray-900 dark:text-white mb-3">Description</h2>
          <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line">{product.description}</p>
        </section>

        {Object.keys(product.specifications).length > 0 && (
          <section className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-lg font-black text-gray-900 dark:text-white mb-3">Specifications</h2>
            <dl className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
              {Object.entries(product.specifications).map(([key, value]) => (
                <div key={key} className="grid grid-cols-2 gap-3 py-2">
                  <dt className="font-semibold text-gray-600 dark:text-gray-300">{key}</dt>
                  <dd className="text-gray-900 dark:text-gray-100">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>

      <ReviewSection
        product={product}
        reviewOrderItemId={reviewOrderItemId}
        reviewError={reviewErrorMessage}
      />
    </div>
  );
}
