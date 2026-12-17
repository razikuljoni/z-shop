import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, Banknote, PackageCheck, Truck } from 'lucide-react';
import type { CategorySummary, CatalogProduct } from '@/lib/catalog';
import { formatBdt } from '@/lib/money';
import { ProductCard } from './ProductCard';

interface StoreHomeProps {
  categories: CategorySummary[];
  newArrivals: CatalogProduct[];
  deals: CatalogProduct[];
  topRated: CatalogProduct[];
  wishlistedIds?: ReadonlySet<string>;
  deliveryFees: Record<'INSIDE_DHAKA' | 'OUTSIDE_DHAKA', number>;
}

function trustItems(fees: Record<'INSIDE_DHAKA' | 'OUTSIDE_DHAKA', number>) {
  return [
    { icon: Banknote, title: 'Cash on delivery', body: 'Pay when your order reaches you' },
    {
      icon: Truck,
      title: 'Nationwide delivery',
      body: `Inside Dhaka ${formatBdt(fees.INSIDE_DHAKA)} · Outside ${formatBdt(fees.OUTSIDE_DHAKA)}`,
    },
    { icon: BadgeCheck, title: 'Verified reviews', body: 'Only from delivered purchases' },
    { icon: PackageCheck, title: 'Order tracking', body: 'Track every step by ID and phone' },
  ];
}

function ProductSection({
  title,
  subtitle,
  href,
  linkLabel = 'View all',
  products,
  wishlistedIds,
}: {
  title: string;
  subtitle?: string;
  href: string;
  linkLabel?: string;
  products: CatalogProduct[];
  wishlistedIds?: ReadonlySet<string>;
}) {
  return (
    <section aria-label={title}>
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink sm:text-2xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
          {linkLabel} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} wishlisted={wishlistedIds?.has(product.id) ?? false} />
        ))}
      </div>
    </section>
  );
}

export function StoreHome({ categories, newArrivals, deals, topRated, wishlistedIds, deliveryFees }: StoreHomeProps) {
  const heroDeals = deals.slice(0, 2);
  const promoCategories = categories.slice(0, 2);

  return (
    <div className="container-page space-y-10 py-5 sm:py-6">
      <section aria-label="Why shop at Z Shop" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {trustItems(deliveryFees).map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="flex items-center gap-3 rounded-xl border border-line bg-card px-3.5 py-3 shadow-soft">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Icon size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{item.title}</p>
                <p className="truncate text-xs text-muted">{item.body}</p>
              </div>
            </div>
          );
        })}
      </section>

      <section className="relative overflow-hidden rounded-2xl bg-header text-white shadow-lift">
        <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-marigold px-3 py-1 text-[11px] font-semibold text-ink">
              <BadgeCheck size={13} aria-hidden="true" /> One store · BDT pricing · Cash on delivery
            </span>
            <h1 className="mt-4 text-[26px] font-bold leading-tight text-white sm:text-[32px]">
              Everyday electronics and home essentials,
              <br className="hidden sm:block" /> delivered across Bangladesh.
            </h1>
            <p className="mt-3 max-w-xl text-sm text-white/80 sm:text-[15px]">
              Browse audio, computers, gaming, and home products at clear prices in taka. Pay cash when your order arrives.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href="/search"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-marigold px-5 text-sm font-semibold text-ink hover:brightness-95"
              >
                Browse all products <ArrowRight size={16} aria-hidden="true" />
              </Link>
              {categories[0] && (
                <Link
                  href={`/category/${categories[0].slug}`}
                  className="inline-flex h-12 items-center rounded-xl border border-white/40 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Shop {categories[0].name}
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {heroDeals.length > 0
              ? heroDeals.map((product) => {
                  const discount =
                    product.compareAtPrice && product.compareAtPrice > product.price
                      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
                      : 0;
                  return (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      className="group rounded-xl bg-white p-3 text-ink transition-transform hover:-translate-y-0.5"
                    >
                      <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-muted">
                        {product.image && (
                          <Image
                            src={product.image}
                            alt={product.title}
                            fill
                            sizes="(max-width: 1024px) 40vw, 180px"
                            className="object-cover transition-transform group-hover:scale-105"
                          />
                        )}
                        {discount > 0 && (
                          <span className="absolute left-2 top-2 rounded-full bg-danger px-2 py-0.5 text-[11px] font-semibold text-white">
                            -{discount}%
                          </span>
                        )}
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs font-semibold leading-snug">{product.title}</p>
                      <p className="mt-1 text-sm font-bold tabular-nums text-primary">{formatBdt(product.price)}</p>
                    </Link>
                  );
                })
              : promoCategories.map((category) => (
                  <Link
                    key={category.id}
                    href={`/category/${category.slug}`}
                    className="group rounded-xl bg-white p-3 text-ink transition-transform hover:-translate-y-0.5"
                  >
                    <div className="relative aspect-square overflow-hidden rounded-lg bg-surface-muted">
                      {category.image && (
                        <Image
                          src={category.image}
                          alt={category.name}
                          fill
                          sizes="(max-width: 1024px) 40vw, 180px"
                          className="object-cover transition-transform group-hover:scale-105"
                        />
                      )}
                    </div>
                    <p className="mt-2 text-sm font-semibold">{category.name}</p>
                  </Link>
                ))}
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section aria-label="Shop by category">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-ink sm:text-2xl">Shop by category</h2>
              <p className="mt-0.5 text-sm text-muted">Find what you need across our departments</p>
            </div>
            <Link href="/search" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
              View all <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.slice(0, 12).map((category) => (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                className="group overflow-hidden rounded-xl border border-line bg-card shadow-soft transition-shadow hover:shadow-lift"
              >
                <div className="relative aspect-[4/3] bg-surface-muted">
                  {category.image ? (
                    <Image
                      src={category.image}
                      alt={category.name}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 200px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-line-strong">
                      {category.name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <h3 className="truncate text-sm font-semibold text-ink group-hover:text-primary">{category.name}</h3>
                  <p className="text-xs text-muted tabular-nums">
                    {category.productCount} {category.productCount === 1 ? 'product' : 'products'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {deals.length > 0 && (
        <ProductSection
          title="On offer"
          subtitle="Real discounts from current catalog prices"
          href="/search?offers=1"
          products={deals.slice(0, 8)}
          wishlistedIds={wishlistedIds}
        />
      )}

      <section aria-label="New arrivals">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-ink sm:text-2xl">New arrivals</h2>
            <p className="mt-0.5 text-sm text-muted">Latest additions to the catalog</p>
          </div>
          <Link href="/search?sort=newest" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">
            See all <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        {newArrivals.length === 0 ? (
          <div className="rounded-xl border border-line bg-card p-8 text-center text-sm text-muted shadow-soft">
            New products are being added soon. Browse the categories above in the meantime.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} wishlisted={wishlistedIds?.has(product.id) ?? false} />
            ))}
          </div>
        )}
      </section>

      {topRated.length > 0 && (
        <ProductSection
          title="Top rated by customers"
          subtitle="Products with verified-purchase reviews"
          href="/search?sort=rating"
          products={topRated.slice(0, 4)}
          wishlistedIds={wishlistedIds}
        />
      )}

      <section aria-label="Why buy from Z Shop" className="rounded-2xl border border-line bg-card p-6 shadow-soft sm:p-8">
        <h2 className="text-xl font-bold text-ink sm:text-2xl">Why buy from Z Shop</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Banknote size={20} className="text-primary" aria-hidden="true" />
            <h3 className="mt-2 text-sm font-semibold text-ink">Pay on delivery</h3>
            <p className="mt-1 text-sm text-muted">Cash on delivery is available nationwide on every order.</p>
          </div>
          <div>
            <Truck size={20} className="text-primary" aria-hidden="true" />
            <h3 className="mt-2 text-sm font-semibold text-ink">Clear delivery fees</h3>
            <p className="mt-1 text-sm text-muted">
              {formatBdt(deliveryFees.INSIDE_DHAKA)} inside Dhaka and{' '}
              {formatBdt(deliveryFees.OUTSIDE_DHAKA)} outside Dhaka, shown before you order.
            </p>
          </div>
          <div>
            <BadgeCheck size={20} className="text-primary" aria-hidden="true" />
            <h3 className="mt-2 text-sm font-semibold text-ink">Verified reviews</h3>
            <p className="mt-1 text-sm text-muted">Only customers whose order was delivered can review a product.</p>
          </div>
          <div>
            <PackageCheck size={20} className="text-primary" aria-hidden="true" />
            <h3 className="mt-2 text-sm font-semibold text-ink">Track your order</h3>
            <p className="mt-1 text-sm text-muted">
              Follow your delivery from confirmation to doorstep with your order ID and phone.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
