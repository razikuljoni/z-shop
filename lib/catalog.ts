import { Prisma } from '../prisma/generated/client';
import { prisma } from './prisma';
import { formatBdt, toPaisa } from './money';

export type CatalogSort = 'relevance' | 'price-asc' | 'price-desc' | 'newest' | 'rating';

export interface CatalogQuery {
  q: string;
  category?: string;
  brand?: string;
  offers?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock: boolean;
  sort: CatalogSort;
  page: number;
}

export interface CatalogProduct {
  id: string;
  slug: string;
  title: string;
  brand: string | null;
  categoryName: string;
  categorySlug: string;
  price: number;
  compareAtPrice: number | null;
  image: string | null;
  rating: number;
  reviewCount: number;
  stock: number;
  inStock: boolean;
  defaultVariantId?: string | null;
}

export interface CategoryFacet {
  name: string;
  slug: string;
  count: number;
}

export interface CatalogFacets {
  categories: CategoryFacet[];
  brands: { name: string; count: number }[];
  priceMin: number;
  priceMax: number;
  ratings: { value: number; count: number }[];
}

export interface CatalogResult {
  products: CatalogProduct[];
  facets: CatalogFacets;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const CATALOG_PAGE_SIZE = 24;

interface PageRow {
  id: string;
  rating: number;
  reviewCount: number;
  stock: number;
  total: number;
}

interface FacetRow {
  id: string;
  categoryName: string;
  categorySlug: string;
  brand: string | null;
  price: number;
  compareAtPrice: number | null;
  rating: number;
  reviewCount: number;
  stock: number;
}

// Card and filter prices follow the cheapest in-stock variant, falling back to
// the cheapest variant overall. Mirrors the variant select in `getCatalog`.
const PRICE_SQL = Prisma.sql`(
  p."basePrice" + COALESCE(
    (SELECT MIN(v."priceDelta") FROM "Variant" v WHERE v."productId" = p.id AND v.stock > 0),
    (SELECT MIN(v."priceDelta") FROM "Variant" v WHERE v."productId" = p.id),
    0
  )
)`;

function searchCondition(q: string): Prisma.Sql {
  return Prisma.sql`(p."searchVector" @@ websearch_to_tsquery('english', ${q}) OR similarity(p."title", ${q}) > 0.12)`;
}

/** Conditions shared by the page and facet queries; facet dimensions are added per query. */
function baseConditions(q: string): Prisma.Sql[] {
  const conditions: Prisma.Sql[] = [Prisma.sql`p."status" = 'ACTIVE'`];
  conditions.push(Prisma.sql`p."archivedAt" IS NULL`);
  if (q) conditions.push(searchCondition(q));
  return conditions;
}

function orderBy(query: CatalogQuery): Prisma.Sql {
  switch (query.sort) {
    case 'price-asc':
      return Prisma.sql`${PRICE_SQL} ASC, p."createdAt" DESC`;
    case 'price-desc':
      return Prisma.sql`${PRICE_SQL} DESC, p."createdAt" DESC`;
    case 'rating':
      return Prisma.sql`COALESCE(rv.avg_rating, 0) DESC, COALESCE(rv.review_count, 0) DESC`;
    case 'newest':
      return Prisma.sql`p."createdAt" DESC`;
    case 'relevance':
      return query.q
        ? Prisma.sql`ts_rank(p."searchVector", websearch_to_tsquery('english', ${query.q})) DESC, p."createdAt" DESC`
        : Prisma.sql`p."createdAt" DESC`;
  }
}

// Aggregates are joined once per query. Column aliases stay quoted to match Prisma's camelCase columns.
const JOIN_SQL = Prisma.sql`
  JOIN "Category" c ON c.id = p."categoryId"
  LEFT JOIN (
    SELECT "productId", AVG(rating)::float AS avg_rating, COUNT(*)::int AS review_count
    FROM "Review" WHERE "isVisible" = true GROUP BY "productId"
  ) rv ON rv."productId" = p.id
  LEFT JOIN (
    SELECT "productId", SUM(stock)::int AS total_stock FROM "Variant" GROUP BY "productId"
  ) st ON st."productId" = p.id
`;

function pageQuery(query: CatalogQuery, limit: number): Prisma.Sql {
  const conditions = baseConditions(query.q);
  if (query.category) conditions.push(Prisma.sql`c.slug = ${query.category}`);
  if (query.brand) conditions.push(Prisma.sql`p."brand" = ${query.brand}`);
  if (query.offers) conditions.push(Prisma.sql`p."compareAtPrice" IS NOT NULL AND p."compareAtPrice" > ${PRICE_SQL}`);
  if (query.minPrice !== undefined) conditions.push(Prisma.sql`${PRICE_SQL} >= ${query.minPrice}`);
  if (query.maxPrice !== undefined) conditions.push(Prisma.sql`${PRICE_SQL} <= ${query.maxPrice}`);
  if (query.inStock) conditions.push(Prisma.sql`COALESCE(st.total_stock, 0) > 0`);
  if (query.minRating) conditions.push(Prisma.sql`COALESCE(rv.avg_rating, 0) >= ${query.minRating}`);

  return Prisma.sql`
    SELECT p.id,
           COALESCE(rv.avg_rating, 0)::float AS rating,
           COALESCE(rv.review_count, 0)::int AS "reviewCount",
           COALESCE(st.total_stock, 0)::int AS stock,
           COUNT(*) OVER()::int AS total
    FROM "Product" p
    ${JOIN_SQL}
    WHERE ${Prisma.join(conditions, ' AND ')}
    ORDER BY ${orderBy(query)}
    LIMIT ${limit} OFFSET 0
  `;
}

function facetQuery(query: CatalogQuery): Prisma.Sql {
  const conditions = baseConditions(query.q);
  return Prisma.sql`
    SELECT p.id, c.name AS "categoryName", c.slug AS "categorySlug", p.brand AS brand,
           ${PRICE_SQL}::int AS price, p."compareAtPrice" AS "compareAtPrice",
           COALESCE(rv.avg_rating, 0)::float AS rating,
           COALESCE(rv.review_count, 0)::int AS "reviewCount",
           COALESCE(st.total_stock, 0)::int AS stock
    FROM "Product" p
    ${JOIN_SQL}
    WHERE ${Prisma.join(conditions, ' AND ')}
  `;
}

function isOffer(row: FacetRow): boolean {
  return row.compareAtPrice !== null && row.compareAtPrice > row.price;
}

function buildFacets(rows: FacetRow[], query: CatalogQuery): CatalogFacets {
  const inStock = (row: FacetRow) => !query.inStock || row.stock > 0;
  const inRating = (row: FacetRow) => !query.minRating || row.rating >= query.minRating;
  const inPrice = (row: FacetRow) =>
    (query.minPrice === undefined || row.price >= query.minPrice) &&
    (query.maxPrice === undefined || row.price <= query.maxPrice);
  const inCategory = (row: FacetRow) => !query.category || row.categorySlug === query.category;
  const inBrand = (row: FacetRow) => !query.brand || row.brand === query.brand;
  const inOffers = (row: FacetRow) => !query.offers || isOffer(row);

  const categoryCounts = new Map<string, { name: string; count: number }>();
  for (const row of rows) {
    if (!inStock(row) || !inRating(row) || !inPrice(row) || !inBrand(row) || !inOffers(row)) continue;
    const current = categoryCounts.get(row.categorySlug);
    categoryCounts.set(row.categorySlug, {
      name: row.categoryName,
      count: (current?.count ?? 0) + 1,
    });
  }

  const brandCounts = new Map<string, number>();
  for (const row of rows) {
    if (!row.brand) continue;
    if (!inStock(row) || !inRating(row) || !inPrice(row) || !inCategory(row) || !inOffers(row)) continue;
    brandCounts.set(row.brand, (brandCounts.get(row.brand) ?? 0) + 1);
  }

  const priced = rows.filter(
    (row) => inStock(row) && inRating(row) && inCategory(row) && inBrand(row) && inOffers(row)
  );
  const prices = priced.map((row) => row.price);

  const rated = rows.filter(
    (row) =>
      inStock(row) && inPrice(row) && inCategory(row) && inBrand(row) && inOffers(row) && row.reviewCount > 0
  );

  return {
    categories: Array.from(categoryCounts, ([slug, { name, count }]) => ({ name, slug, count })).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    ),
    brands: Array.from(brandCounts, ([name, count]) => ({ name, count })).sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name)
    ),
    priceMin: prices.length > 0 ? Math.min(...prices) : 0,
    priceMax: prices.length > 0 ? Math.max(...prices) : 0,
    // "4 stars & up" style buckets, computed from the rows that actually have reviews.
    ratings: [4, 3, 2, 1].map((value) => ({
      value,
      count: rated.filter((row) => row.rating >= value).length,
    })),
  };
}

export async function getCatalog(query: CatalogQuery): Promise<CatalogResult> {
  // "Load more" is cumulative: page 2 includes pages 1 and 2 in the URL state.
  const limit = CATALOG_PAGE_SIZE * query.page;
  const [rows, facetRows] = await Promise.all([
    prisma.$queryRaw<PageRow[]>(pageQuery(query, limit)),
    prisma.$queryRaw<FacetRow[]>(facetQuery(query)),
  ]);

  const total = rows[0]?.total ?? 0;
  const ids = rows.map((row) => row.id);

  const products =
    ids.length > 0
      ? await prisma.product.findMany({
          where: { id: { in: ids } },
          select: {
            id: true,
            slug: true,
            title: true,
            brand: true,
            basePrice: true,
            compareAtPrice: true,
            images: true,
            category: { select: { name: true, slug: true } },
            variants: {
              orderBy: { priceDelta: 'asc' },
              select: { id: true, priceDelta: true, stock: true },
            },
          },
        })
      : [];

  const byId = new Map(products.map((product) => [product.id, product]));
  const ordered: CatalogProduct[] = [];
  for (const row of rows) {
    const product = byId.get(row.id);
    if (!product) continue;
    const cheapest = product.variants.find((variant) => variant.stock > 0) ?? product.variants[0];
    const defaultVariant = product.variants.find((variant) => variant.stock > 0) ?? null;
    ordered.push({
      id: product.id,
      slug: product.slug,
      title: product.title,
      brand: product.brand,
      categoryName: product.category.name,
      categorySlug: product.category.slug,
      price: product.basePrice + (cheapest?.priceDelta ?? 0),
      compareAtPrice: product.compareAtPrice,
      image: product.images[0] ?? null,
      rating: row.rating,
      reviewCount: row.reviewCount,
      stock: row.stock,
      inStock: row.stock > 0,
      defaultVariantId: defaultVariant?.id ?? null,
    });
  }

  return {
    products: ordered,
    facets: buildFacets(facetRows, query),
    total,
    page: query.page,
    pageSize: CATALOG_PAGE_SIZE,
    totalPages: Math.max(1, Math.ceil(total / CATALOG_PAGE_SIZE)),
  };
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
  image: string | null;
}

export async function getCategories(): Promise<CategorySummary[]> {
  const categories = await prisma.category.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      products: {
        where: { status: 'ACTIVE', archivedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { images: true },
      },
      _count: { select: { products: { where: { status: 'ACTIVE', archivedAt: null } } } },
    },
  });

  return categories
    .map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      productCount: category._count.products,
      image: category.products[0]?.images[0] ?? null,
    }))
    .filter((category) => category.productCount > 0);
}

export async function getCategoryBySlug(slug: string) {
  return prisma.category.findUnique({ where: { slug }, select: { name: true, slug: true, description: true } });
}

export async function getNewArrivals(limit = 8): Promise<CatalogProduct[]> {
  const products = await prisma.product.findMany({
    where: { status: 'ACTIVE', archivedAt: null },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      slug: true,
      title: true,
      brand: true,
      basePrice: true,
      compareAtPrice: true,
      images: true,
      category: { select: { name: true, slug: true } },
      variants: { orderBy: { priceDelta: 'asc' }, select: { id: true, priceDelta: true, stock: true } },
    },
  });

  const ids = products.map((product) => product.id);
  const ratings =
    ids.length > 0
      ? await prisma.review.groupBy({
          by: ['productId'],
          where: { productId: { in: ids }, isVisible: true },
          _avg: { rating: true },
          _count: { _all: true },
        })
      : [];
  const ratingById = new Map(
    ratings.map((row) => [row.productId, { rating: row._avg.rating ?? 0, count: row._count._all }])
  );

  return products.map((product) => {
    const stock = product.variants.reduce((sum, variant) => sum + variant.stock, 0);
    const aggregate = ratingById.get(product.id);
    const cheapest = product.variants.find((variant) => variant.stock > 0) ?? product.variants[0];
    const defaultVariant = product.variants.find((variant) => variant.stock > 0) ?? null;
    return {
      id: product.id,
      slug: product.slug,
      title: product.title,
      brand: product.brand,
      categoryName: product.category.name,
      categorySlug: product.category.slug,
      price: product.basePrice + (cheapest?.priceDelta ?? 0),
      compareAtPrice: product.compareAtPrice,
      image: product.images[0] ?? null,
      rating: aggregate?.rating ?? 0,
      reviewCount: aggregate?.count ?? 0,
      stock,
      inStock: stock > 0,
      defaultVariantId: defaultVariant?.id ?? null,
    };
  });
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      category: true,
      variants: { orderBy: [{ priceDelta: 'asc' }, { name: 'asc' }] },
      reviews: {
        where: { isVisible: true },
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { name: true } } },
      },
    },
  });
}

/** Serialisable product detail for the server page. */
export async function getProductDetail(slug: string) {
  const product = await getProductBySlug(slug);
  if (!product || product.status !== 'ACTIVE' || product.archivedAt) return null;

  const reviewCount = product.reviews.length;
  const rating =
    reviewCount > 0 ? product.reviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount : 0;
  const distribution = [5, 4, 3, 2, 1].map((stars) => {
    const count = product.reviews.filter((review) => review.rating === stars).length;
    return { stars, count, percent: reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0 };
  });

  return {
    id: product.id,
    slug: product.slug,
    title: product.title,
    brand: product.brand,
    description: product.description,
    categoryName: product.category.name,
    categorySlug: product.category.slug,
    price: product.basePrice,
    compareAtPrice: product.compareAtPrice,
    images: product.images,
    features: product.features,
    specifications:
      product.specifications && typeof product.specifications === 'object'
        ? (product.specifications as Record<string, string>)
        : {},
    variants: product.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      price: product.basePrice + variant.priceDelta,
      stock: variant.stock,
    })),
    rating,
    reviewCount,
    distribution,
    reviews: product.reviews.map((review) => ({
      id: review.id,
      rating: review.rating,
      title: review.title,
      body: review.body,
      author: review.user.name ?? 'Verified buyer',
      createdAt: review.createdAt.toISOString(),
      helpfulCount: review.helpfulCount,
    })),
  };
}

export type ProductDetailData = NonNullable<Awaited<ReturnType<typeof getProductDetail>>>;

/** Display helper for template-free labels. */
export function priceRangeLabel(min: number, max: number): string {
  return `${formatBdt(min)} – ${formatBdt(max)}`;
}

export { formatBdt, toPaisa };
