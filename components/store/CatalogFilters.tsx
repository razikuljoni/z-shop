import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { formatBdt } from '@/lib/money';
import { catalogHref } from '@/lib/catalog-params';
import type { CatalogFacets, CatalogQuery } from '@/lib/catalog';

export const SORT_OPTIONS = [
  { label: 'Featured', value: 'relevance' },
  { label: 'Newest', value: 'newest' },
  { label: 'Price: low to high', value: 'price-asc' },
  { label: 'Price: high to low', value: 'price-desc' },
  { label: 'Top rated', value: 'rating' },
] as const;

const ACTIVE = 'font-semibold text-primary';
const IDLE = 'text-body hover:text-primary';

function optionClass(active: boolean) {
  return `flex min-h-9 items-center gap-2 rounded-lg px-2 text-sm ${active ? `${ACTIVE} bg-primary-soft` : IDLE}`;
}

interface CatalogFiltersProps {
  basePath: string;
  query: CatalogQuery;
  facets: CatalogFacets;
  showCategories: boolean;
}

export function CatalogFilters({ basePath, query, facets, showCategories }: CatalogFiltersProps) {
  return (
    <aside className="space-y-6 text-sm" aria-label="Filters">
      <section>
        <h2 className="mb-2 text-sm font-semibold text-ink">Sort by</h2>
        <ul className="space-y-0.5">
          {SORT_OPTIONS.map((option) => {
            const active = query.sort === option.value;
            return (
              <li key={option.value}>
                <Link
                  href={catalogHref(basePath, query, { sort: option.value, page: 1 })}
                  className={optionClass(active)}
                  aria-current={active ? 'true' : undefined}
                >
                  {option.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {showCategories && facets.categories.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">Category</h2>
          <ul className="space-y-0.5">
            {query.category && (
              <li>
                <Link href={`/search${catalogHref('', { ...query, category: undefined })}`} className={optionClass(false)}>
                  All categories
                </Link>
              </li>
            )}
            {facets.categories.map((category) => {
              const active = query.category === category.slug;
              return (
                <li key={category.slug}>
                  <Link
                    href={`/category/${category.slug}${catalogHref('', { ...query, category: undefined })}`}
                    className={optionClass(active)}
                    aria-current={active ? 'true' : undefined}
                  >
                    <span className="min-w-0 flex-1 truncate">{category.name}</span>
                    <span className="text-xs text-muted">({category.count})</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {facets.brands.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-ink">Brand</h2>
          <ul className="max-h-56 space-y-0.5 overflow-y-auto pr-1">
            {query.brand && (
              <li>
                <Link href={catalogHref(basePath, query, { brand: undefined, page: 1 })} className={optionClass(false)}>
                  All brands
                </Link>
              </li>
            )}
            {facets.brands.map((brand) => {
              const active = query.brand === brand.name;
              return (
                <li key={brand.name}>
                  <Link
                    href={catalogHref(basePath, query, { brand: active ? undefined : brand.name, page: 1 })}
                    className={optionClass(active)}
                    aria-current={active ? 'true' : undefined}
                  >
                    <span className="min-w-0 flex-1 truncate">{brand.name}</span>
                    <span className="text-xs text-muted">({brand.count})</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold text-ink">Price (৳)</h2>
        <form action={basePath} method="get" className="space-y-2">
          {query.q && <input type="hidden" name="q" value={query.q} />}
          {query.brand && <input type="hidden" name="brand" value={query.brand} />}
          {query.offers && <input type="hidden" name="offers" value="1" />}
          {query.sort !== 'relevance' && <input type="hidden" name="sort" value={query.sort} />}
          {query.minRating !== undefined && <input type="hidden" name="rating" value={query.minRating} />}
          {query.inStock && <input type="hidden" name="stock" value="1" />}
          <div className="flex items-center gap-2">
            <label htmlFor="min-price" className="sr-only">
              Minimum price
            </label>
            <input
              id="min-price"
              name="minPrice"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder={facets.priceMin > 0 ? String(facets.priceMin / 100) : 'Min'}
              defaultValue={query.minPrice !== undefined ? query.minPrice / 100 : ''}
              className="h-11 w-full min-w-0 rounded-lg border border-line bg-card px-2.5 text-sm text-ink placeholder:text-muted focus:border-primary"
            />
            <span className="text-muted">–</span>
            <label htmlFor="max-price" className="sr-only">
              Maximum price
            </label>
            <input
              id="max-price"
              name="maxPrice"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder={facets.priceMax > 0 ? String(facets.priceMax / 100) : 'Max'}
              defaultValue={query.maxPrice !== undefined ? query.maxPrice / 100 : ''}
              className="h-11 w-full min-w-0 rounded-lg border border-line bg-card px-2.5 text-sm text-ink placeholder:text-muted focus:border-primary"
            />
          </div>
          <button
            type="submit"
            className="h-11 w-full rounded-lg bg-primary text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Apply price
          </button>
        </form>
        {facets.priceMax > 0 && (
          <p className="mt-2 text-xs text-muted tabular-nums">
            Catalog range: {formatBdt(facets.priceMin)} – {formatBdt(facets.priceMax)}
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-ink">Customer rating</h2>
        <ul className="space-y-0.5">
          {facets.ratings.map((option) => {
            const active = query.minRating === option.value;
            return (
              <li key={option.value}>
                <Link
                  href={catalogHref(basePath, query, {
                    minRating: active ? undefined : option.value,
                    page: 1,
                  })}
                  className={optionClass(active)}
                  aria-current={active ? 'true' : undefined}
                >
                  {option.value}★ &amp; up <span className="text-xs text-muted">({option.count})</span>
                </Link>
              </li>
            );
          })}
          {facets.ratings.every((option) => option.count === 0) && (
            <li className="text-xs text-muted">Ratings appear after verified purchases.</li>
          )}
        </ul>
      </section>

      <section className="space-y-1">
        <h2 className="mb-2 text-sm font-semibold text-ink">Availability</h2>
        <Link
          href={catalogHref(basePath, query, { offers: !query.offers, page: 1 })}
          className={optionClass(Boolean(query.offers))}
          aria-pressed={Boolean(query.offers)}
        >
          On offer only
        </Link>
        <Link
          href={catalogHref(basePath, query, { inStock: !query.inStock, page: 1 })}
          className={optionClass(query.inStock)}
          aria-pressed={query.inStock}
        >
          In stock only
        </Link>
      </section>

      <Link
        href={catalogHref(basePath, query, {
          brand: undefined,
          offers: false,
          minPrice: undefined,
          maxPrice: undefined,
          minRating: undefined,
          inStock: false,
          sort: 'relevance',
          page: 1,
        })}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <SlidersHorizontal size={14} aria-hidden="true" /> Clear all filters
      </Link>
    </aside>
  );
}
