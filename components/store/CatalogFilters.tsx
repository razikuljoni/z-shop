import Link from 'next/link';
import { formatBdt } from '@/lib/money';
import { catalogHref } from '@/lib/catalog-params';
import type { CatalogFacets, CatalogQuery } from '@/lib/catalog';

const SORT_OPTIONS = [
  { label: 'Relevance', value: 'relevance' },
  { label: 'Newest', value: 'newest' },
  { label: 'Price: low to high', value: 'price-asc' },
  { label: 'Price: high to low', value: 'price-desc' },
  { label: 'Top rated', value: 'rating' },
] as const;

interface CatalogFiltersProps {
  basePath: string;
  query: CatalogQuery;
  facets: CatalogFacets;
  showCategories: boolean;
}

export function CatalogFilters({ basePath, query, facets, showCategories }: CatalogFiltersProps) {
  const queryString = catalogHref('', query);
  const activeCategory = query.category;

  return (
    <aside className="space-y-6 text-sm" aria-label="Filters">
      <section>
        <h2 className="font-bold text-gray-900 dark:text-white mb-2">Sort by</h2>
        <ul className="space-y-1">
          {SORT_OPTIONS.map((option) => {
            const active = query.sort === option.value;
            return (
              <li key={option.value}>
                <Link
                  href={catalogHref(basePath, query, { sort: option.value, page: 1 })}
                  className={
                    active
                      ? 'font-bold text-amber-600 dark:text-amber-400'
                      : 'text-gray-600 dark:text-gray-300 hover:text-amber-600'
                  }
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
          <h2 className="font-bold text-gray-900 dark:text-white mb-2">Category</h2>
          <ul className="space-y-1">
            {activeCategory && (
              <li>
                <Link href={`/search${queryString}`} className="text-amber-600 dark:text-amber-400 font-bold">
                  All categories
                </Link>
              </li>
            )}
            {facets.categories.map((category) => (
              <li key={category.slug}>
                <Link
                  href={`/category/${category.slug}${queryString}`}
                  className={
                    activeCategory === category.slug
                      ? 'font-bold text-amber-600 dark:text-amber-400'
                      : 'text-gray-600 dark:text-gray-300 hover:text-amber-600'
                  }
                >
                  {category.name}{' '}
                  <span className="text-xs text-gray-400">({category.count})</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="font-bold text-gray-900 dark:text-white mb-2">Price (৳)</h2>
        <form action={basePath} method="get" className="space-y-2">
          {query.q && <input type="hidden" name="q" value={query.q} />}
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
              className="w-full min-w-0 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm"
            />
            <span className="text-gray-400">–</span>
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
              className="w-full min-w-0 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold py-1.5 hover:bg-slate-700 dark:hover:bg-white transition-colors"
          >
            Apply price
          </button>
        </form>
        {facets.priceMax > 0 && (
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Catalog range: {formatBdt(facets.priceMin)} – {formatBdt(facets.priceMax)}
          </p>
        )}
      </section>

      <section>
        <h2 className="font-bold text-gray-900 dark:text-white mb-2">Customer rating</h2>
        <ul className="space-y-1">
          {facets.ratings.map((option) => {
            const active = query.minRating === option.value;
            return (
              <li key={option.value}>
                <Link
                  href={catalogHref(basePath, query, {
                    minRating: active ? undefined : option.value,
                    page: 1,
                  })}
                  className={
                    active
                      ? 'font-bold text-amber-600 dark:text-amber-400'
                      : 'text-gray-600 dark:text-gray-300 hover:text-amber-600'
                  }
                >
                  {option.value}★ &amp; up <span className="text-xs text-gray-400">({option.count})</span>
                </Link>
              </li>
            );
          })}
          {facets.ratings.every((option) => option.count === 0) && (
            <li className="text-xs text-gray-500 dark:text-gray-400">
              No reviews yet. Ratings appear after verified purchases.
            </li>
          )}
        </ul>
      </section>

      <section>
        <h2 className="font-bold text-gray-900 dark:text-white mb-2">Availability</h2>
        <Link
          href={catalogHref(basePath, query, { inStock: !query.inStock, page: 1 })}
          className={
            query.inStock
              ? 'font-bold text-amber-600 dark:text-amber-400'
              : 'text-gray-600 dark:text-gray-300 hover:text-amber-600'
          }
        >
          {query.inStock ? '✓ In stock only' : 'In stock only'}
        </Link>
      </section>

      <Link
        href={catalogHref(basePath, query, {
          minPrice: undefined,
          maxPrice: undefined,
          minRating: undefined,
          inStock: false,
          sort: 'relevance',
          page: 1,
        })}
        className="inline-block text-xs font-bold text-gray-600 dark:text-gray-300 hover:text-amber-600 underline"
      >
        Clear filters
      </Link>
    </aside>
  );
}
