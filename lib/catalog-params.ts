import type { CatalogQuery, CatalogSort } from './catalog';
import { toPaisa } from './money';

export type RawSearchParams = Record<string, string | string[] | undefined>;

const SORTS: CatalogSort[] = ['relevance', 'price-asc', 'price-desc', 'newest', 'rating'];

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseTaka(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return undefined;
  return toPaisa(amount);
}

export interface ParseOptions {
  category?: string;
  pageSize?: number;
}

export function parseCatalogQuery(params: RawSearchParams, options: ParseOptions = {}): CatalogQuery {
  const q = (first(params.q) ?? '').trim().slice(0, 100);

  const rawMin = parseTaka(first(params.minPrice));
  const rawMax = parseTaka(first(params.maxPrice));
  const minPrice = rawMin !== undefined && rawMax !== undefined ? Math.min(rawMin, rawMax) : rawMin;
  const maxPrice = rawMin !== undefined && rawMax !== undefined ? Math.max(rawMin, rawMax) : rawMax;

  const ratingValue = Number(first(params.rating));
  const minRating =
    Number.isInteger(ratingValue) && ratingValue >= 1 && ratingValue <= 5 ? ratingValue : undefined;

  const pageValue = Number(first(params.page));
  const page = Number.isInteger(pageValue) && pageValue >= 1 ? Math.min(pageValue, 10_000) : 1;

  const sortValue = first(params.sort) as CatalogSort | undefined;
  const sort = sortValue && SORTS.includes(sortValue) ? sortValue : 'relevance';

  const stockValue = first(params.stock);
  const offersValue = first(params.offers);
  const brandValue = (first(params.brand) ?? '').trim().slice(0, 80);

  return {
    q,
    category: options.category,
    brand: brandValue || undefined,
    offers: offersValue === '1' || offersValue === 'true',
    minPrice,
    maxPrice,
    minRating,
    inStock: stockValue === '1' || stockValue === 'true',
    sort,
    page,
  };
}

/** Build a filtered URL for /search or /category/[slug]. Category lives in the path. */
export function catalogHref(basePath: string, query: CatalogQuery, overrides: Partial<CatalogQuery> = {}): string {
  const next = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (next.q) params.set('q', next.q);
  if (next.brand) params.set('brand', next.brand);
  if (next.offers) params.set('offers', '1');
  if (next.minPrice !== undefined) params.set('minPrice', String(next.minPrice / 100));
  if (next.maxPrice !== undefined) params.set('maxPrice', String(next.maxPrice / 100));
  if (next.minRating !== undefined) params.set('rating', String(next.minRating));
  if (next.inStock) params.set('stock', '1');
  if (next.sort !== 'relevance') params.set('sort', next.sort);
  if (next.page > 1) params.set('page', String(next.page));

  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}
