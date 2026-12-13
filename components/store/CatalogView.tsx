import Link from 'next/link';
import { ProductCard } from './ProductCard';
import { CatalogFilters } from './CatalogFilters';
import { catalogHref } from '@/lib/catalog-params';
import type { CatalogQuery, CatalogResult } from '@/lib/catalog';

interface CatalogViewProps {
  basePath: string;
  query: CatalogQuery;
  result: CatalogResult;
  heading: string;
  description?: string;
  showCategories?: boolean;
  wishlistedIds?: ReadonlySet<string>;
}

export function CatalogView({
  basePath,
  query,
  result,
  heading,
  description,
  showCategories = true,
  wishlistedIds,
}: CatalogViewProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6">
      <nav aria-label="Breadcrumb" className="text-xs text-gray-500 dark:text-gray-400 mb-3">
        <Link href="/" className="hover:underline">
          Home
        </Link>{' '}
        / <span className="text-gray-700 dark:text-gray-200">{heading}</span>
      </nav>

      <div className="flex flex-col gap-1 mb-5">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white">{heading}</h1>
        {description && <p className="text-sm text-gray-600 dark:text-gray-300 max-w-3xl">{description}</p>}
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {result.total} {result.total === 1 ? 'product' : 'products'}
          {query.q ? ` for “${query.q}”` : ''}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6">
        <CatalogFilters basePath={basePath} query={query} facets={result.facets} showCategories={showCategories} />

        <div>
          {result.products.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center">
              <p className="font-bold text-gray-900 dark:text-white">No products match these filters.</p>
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                Try a different search term, price range, or clear the filters.
              </p>
              <Link
                href={basePath}
                className="inline-block mt-4 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
              >
                Reset filters
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {result.products.map((product) => (
                <ProductCard key={product.id} product={product} wishlisted={wishlistedIds?.has(product.id) ?? false} />
              ))}
            </div>
          )}

          {result.totalPages > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-3 text-sm">
              {result.page > 1 ? (
                <Link
                  href={catalogHref(basePath, query, { page: result.page - 1 })}
                  className="rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold hover:border-amber-400"
                >
                  Previous
                </Link>
              ) : (
                <span className="rounded-lg border border-gray-200 dark:border-slate-800 px-3 py-1.5 text-gray-400">
                  Previous
                </span>
              )}
              <span className="text-gray-600 dark:text-gray-300">
                Page {result.page} of {result.totalPages}
              </span>
              {result.page < result.totalPages ? (
                <Link
                  href={catalogHref(basePath, query, { page: result.page + 1 })}
                  className="rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold hover:border-amber-400"
                >
                  Next
                </Link>
              ) : (
                <span className="rounded-lg border border-gray-200 dark:border-slate-800 px-3 py-1.5 text-gray-400">
                  Next
                </span>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
