import Link from 'next/link';
import { ChevronRight, X } from 'lucide-react';
import { ProductCard } from './ProductCard';
import { CatalogFilters } from './CatalogFilters';
import { MobileFilterBar } from './MobileFilterBar';
import { catalogHref } from '@/lib/catalog-params';
import { formatBdt } from '@/lib/money';
import type { CatalogQuery, CatalogResult } from '@/lib/catalog';

interface CatalogViewProps {
  basePath: string;
  query: CatalogQuery;
  result: CatalogResult;
  heading: string;
  description?: string;
  showCategories?: boolean;
  wishlistedIds?: ReadonlySet<string>;
  suggestedCategories?: { name: string; slug: string }[];
}

interface ActiveChip {
  label: string;
  href: string;
}

function buildChips(basePath: string, query: CatalogQuery): ActiveChip[] {
  const chips: ActiveChip[] = [];
  if (query.q) {
    chips.push({
      label: `Search: “${query.q}”`,
      href: catalogHref(basePath, query, { q: '', page: 1 }),
    });
  }
  if (query.category) {
    chips.push({
      label: `Category: ${query.category}`,
      href: `/search${catalogHref('', { ...query, category: undefined })}`,
    });
  }
  if (query.brand) {
    chips.push({ label: `Brand: ${query.brand}`, href: catalogHref(basePath, query, { brand: undefined, page: 1 }) });
  }
  if (query.offers) {
    chips.push({ label: 'On offer', href: catalogHref(basePath, query, { offers: false, page: 1 }) });
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const min = query.minPrice !== undefined ? formatBdt(query.minPrice) : formatBdt(0);
    const max = query.maxPrice !== undefined ? formatBdt(query.maxPrice) : 'Any';
    chips.push({
      label: `Price: ${min} – ${max}`,
      href: catalogHref(basePath, query, { minPrice: undefined, maxPrice: undefined, page: 1 }),
    });
  }
  if (query.minRating !== undefined) {
    chips.push({
      label: `${query.minRating}★ & up`,
      href: catalogHref(basePath, query, { minRating: undefined, page: 1 }),
    });
  }
  if (query.inStock) {
    chips.push({ label: 'In stock only', href: catalogHref(basePath, query, { inStock: false, page: 1 }) });
  }
  return chips;
}

export function CatalogView({
  basePath,
  query,
  result,
  heading,
  description,
  showCategories = true,
  wishlistedIds,
  suggestedCategories = [],
}: CatalogViewProps) {
  const chips = buildChips(basePath, query);
  const clearAllHref = catalogHref(basePath, query, {
    q: '',
    brand: undefined,
    offers: false,
    minPrice: undefined,
    maxPrice: undefined,
    minRating: undefined,
    inStock: false,
    sort: 'relevance',
    page: 1,
  });
  const filters = (
    <CatalogFilters basePath={basePath} query={query} facets={result.facets} showCategories={showCategories} />
  );
  const remaining = result.total - result.products.length;

  return (
    <div className="container-page py-5 sm:py-6">
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-[13px] text-muted">
        <Link href="/" className="hover:text-primary hover:underline">
          Home
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="text-body">{heading}</span>
      </nav>

      <div className="mb-5">
        <h1 className="text-[24px] font-bold leading-tight text-ink sm:text-[32px]">{heading}</h1>
        {description && <p className="mt-1 max-w-3xl text-[15px] text-body">{description}</p>}
        <p className="mt-2 text-[13px] text-muted tabular-nums" aria-live="polite">
          Showing {result.products.length} of {result.total} {result.total === 1 ? 'product' : 'products'}
          {query.q ? ` for “${query.q}”` : ''}
        </p>
      </div>

      {chips.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <Link
              key={chip.label}
              href={chip.href}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs font-medium text-body hover:border-line-strong"
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label}
              <X size={13} aria-hidden="true" />
            </Link>
          ))}
          <Link href={clearAllHref} className="text-xs font-semibold text-primary hover:underline">
            Clear all
          </Link>
        </div>
      )}

      <MobileFilterBar total={result.total}>{filters}</MobileFilterBar>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="hidden lg:block">
          <div className="sticky top-[132px] max-h-[calc(100vh-8rem)] overflow-y-auto rounded-xl border border-line bg-card p-4 shadow-soft">
            {filters}
          </div>
        </div>

        <div className="min-w-0">
          {result.products.length === 0 ? (
            <div className="rounded-xl border border-line bg-card p-8 text-center shadow-soft sm:p-10">
              <p className="text-base font-semibold text-ink">No products match these filters.</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted">
                Try a different search term, widen the price range, or clear the active filters.
              </p>
              <Link
                href={clearAllHref}
                className="mt-5 inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Clear filters
              </Link>
              {suggestedCategories.length > 0 && (
                <div className="mt-6">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">Browse categories</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {suggestedCategories.map((category) => (
                      <Link
                        key={category.slug}
                        href={`/category/${category.slug}`}
                        className="inline-flex h-9 items-center rounded-full border border-line-strong bg-card px-3 text-sm font-medium text-body hover:border-primary hover:text-primary"
                      >
                        {category.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              {result.products.map((product) => (
                <ProductCard key={product.id} product={product} wishlisted={wishlistedIds?.has(product.id) ?? false} />
              ))}
            </div>
          )}

          {result.products.length > 0 && result.page < result.totalPages && (
            <div className="mt-8 flex flex-col items-center gap-2">
              <Link
                href={catalogHref(basePath, query, { page: result.page + 1 })}
                className="inline-flex h-12 items-center rounded-xl border border-line-strong bg-card px-6 text-sm font-semibold text-ink hover:border-primary hover:text-primary"
              >
                Load more products
              </Link>
              <p className="text-xs text-muted tabular-nums">
                {remaining} more {remaining === 1 ? 'product' : 'products'} available
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
