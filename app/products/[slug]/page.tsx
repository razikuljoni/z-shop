import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { getCatalog, getProductDetail } from '@/lib/catalog';
import { getCurrentUser } from '@/lib/auth';
import { findReviewableItemId } from '@/lib/reviews';
import { siteUrl } from '@/lib/site';
import { ProductGallery } from '@/components/store/ProductGallery';
import { VariantPicker } from '@/components/store/VariantPicker';
import { RatingStars, ReviewSection } from '@/components/store/ReviewSection';
import { ProductCard } from '@/components/store/ProductCard';
import { Badge } from '@/components/ui/badge';
import { wishlistProductIds } from '@/lib/wishlist';
import { formatPrice } from '@/lib/money';
import { feesFromSettings, getStoreSettings } from '@/lib/store-settings';

export const dynamic = 'force-dynamic';

type ProductPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ reviewError?: string; variant?: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductDetail(slug);
  if (!product) return { title: 'Product not found' };

  const description = product.description.slice(0, 160);
  const images = product.images.length > 0 ? product.images.slice(0, 4) : ['/opengraph-image'];
  return {
    title: product.title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.title,
      description,
      url: `/products/${product.slug}`,
      type: 'website',
      siteName: 'Z Shop',
      locale: 'en_BD',
      images,
    },
    twitter: { card: 'summary_large_image', title: product.title, description, images },
  };
}

export default async function ProductPage({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  const [{ reviewError, variant }, product, user, settings] = await Promise.all([
    searchParams,
    getProductDetail(slug),
    getCurrentUser(),
    getStoreSettings(),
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

  const [reviewOrderItemId, wishlistedIds, relatedResult] = await Promise.all([
    user ? findReviewableItemId(user.id, product.id) : Promise.resolve(null),
    user ? wishlistProductIds(user.id) : Promise.resolve(new Set<string>()),
    getCatalog({
      q: '',
      category: product.categorySlug,
      inStock: true,
      sort: 'newest',
      page: 1,
    }),
  ]);
  const related = relatedResult.products.filter((item) => item.id !== product.id).slice(0, 4);

  const lowestPrice =
    product.variants.length > 0
      ? Math.min(...product.variants.filter((item) => item.stock > 0).map((item) => item.price), ...product.variants.map((item) => item.price))
      : product.price;
  const inStock = product.variants.some((item) => item.stock > 0);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    image: product.images,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'BDT',
      price: (lowestPrice / 100).toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${siteUrl()}/products/${product.slug}`,
    },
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

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl() },
      {
        '@type': 'ListItem',
        position: 2,
        name: product.categoryName,
        item: `${siteUrl()}/category/${product.categorySlug}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.title,
        item: `${siteUrl()}/products/${product.slug}`,
      },
    ],
  };
  const deliveryFees = feesFromSettings(settings);

  return (
    <div className="container-page py-5 sm:py-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLd, breadcrumbLd]).replace(/</g, '\\u003c') }}
      />

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[13px] text-muted">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link href={`/category/${product.categorySlug}`} className="hover:text-primary">
          {product.categoryName}
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="line-clamp-1 text-body">{product.title}</span>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <ProductGallery images={product.images} title={product.title} />
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/category/${product.categorySlug}`}
                className="text-xs font-semibold uppercase tracking-wide text-primary hover:underline"
              >
                {product.categoryName}
              </Link>
              {product.brand && (
                <span className="text-xs text-muted">· {product.brand}</span>
              )}
            </div>
            <h1 className="text-[24px] font-bold leading-tight text-ink sm:text-[28px]">
              {product.title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              {product.reviewCount > 0 ? (
                <>
                  <RatingStars rating={product.rating} />
                  <a href="#reviews" className="font-semibold text-primary hover:underline">
                    {product.rating.toFixed(1)} · {product.reviewCount}{' '}
                    {product.reviewCount === 1 ? 'review' : 'reviews'}
                  </a>
                </>
              ) : (
                <a href="#reviews" className="text-muted hover:underline">
                  No reviews yet
                </a>
              )}
            </div>
          </div>

          {product.features.length > 0 && (
            <section>
              <h2 className="mb-1.5 text-sm font-semibold text-ink">Highlights</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm text-body">
                {product.features.slice(0, 5).map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="hidden lg:block">
            <div className="space-y-3 rounded-2xl border border-line bg-card p-4 text-[13px] text-body shadow-soft">
              <p className="flex items-start gap-2">
                <Truck size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                Delivery charge is calculated from your zone at checkout: Inside Dhaka{' '}
                {formatPrice(deliveryFees.INSIDE_DHAKA)}, Outside Dhaka {formatPrice(deliveryFees.OUTSIDE_DHAKA)}.
              </p>
              <p className="flex items-start gap-2">
                <RotateCcw size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                Returns can be requested after delivery from your account orders.
              </p>
              <p className="flex items-start gap-2">
                <ShieldCheck size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                Reviews come only from delivered orders.
              </p>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-3 lg:sticky lg:top-24">
          <div className="rounded-2xl border border-line bg-card p-4 shadow-soft sm:p-5">
            <VariantPicker
              variants={product.variants}
              compareAtPrice={product.compareAtPrice}
              signedIn={Boolean(user)}
              productSlug={product.slug}
              productId={product.id}
              wishlisted={wishlistedIds.has(product.id)}
              initialVariantId={variant}
              deliveryFees={feesFromSettings(settings)}
            />
          </div>
        </aside>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <h2 className="mb-3 text-lg font-bold text-ink">Description</h2>
          <p className="whitespace-pre-line text-sm text-body">{product.description}</p>
        </section>

        {Object.keys(product.specifications).length > 0 && (
          <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
            <h2 className="mb-3 text-lg font-bold text-ink">Specifications</h2>
            <dl className="divide-y divide-line text-sm">
              {Object.entries(product.specifications).map(([key, value]) => (
                <div key={key} className="grid grid-cols-2 gap-3 py-2">
                  <dt className="font-semibold text-muted">{key}</dt>
                  <dd className="text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>

      <section className="mt-6 grid gap-3 rounded-2xl border border-line bg-card p-5 text-sm text-body shadow-soft sm:grid-cols-3">
        <div>
          <h2 className="mb-1 font-semibold text-ink">Delivery</h2>
          <p>Cash on delivery is available nationwide. Charges are applied by delivery zone at checkout.</p>
        </div>
        <div>
          <h2 className="mb-1 font-semibold text-ink">Returns</h2>
          <p>Request a return from your delivered order in your account; our team reviews each request.</p>
        </div>
        <div>
          <h2 className="mb-1 font-semibold text-ink">Payment</h2>
          <p>
            Pay cash when your order arrives. <Badge variant="success">COD</Badge>
          </p>
        </div>
      </section>

      <div className="mt-10">
        <ReviewSection
          product={product}
          reviewOrderItemId={reviewOrderItemId}
          reviewError={reviewErrorMessage}
        />
      </div>

      {related.length > 0 && (
        <section className="mt-10" aria-label="Related products">
          <h2 className="mb-3 text-xl font-bold text-ink sm:text-2xl">Related products</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} wishlisted={wishlistedIds.has(item.id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
