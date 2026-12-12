import { prisma } from './prisma';

export interface WishlistEntry {
  productId: string;
  slug: string;
  title: string;
  brand: string | null;
  categoryName: string;
  price: number;
  compareAtPrice: number | null;
  image: string | null;
  rating: number;
  reviewCount: number;
  stock: number;
  inStock: boolean;
  available: boolean;
}

export type ToggleResult =
  | { ok: true; wishlisted: boolean }
  | { ok: false; reason: 'not-found' | 'unavailable' };

/** Product ids the user has wishlisted (empty for signed-out). */
export async function wishlistProductIds(userId: string | null): Promise<Set<string>> {
  if (!userId) return new Set();
  const rows = await prisma.wishlistItem.findMany({
    where: { userId },
    select: { productId: true },
  });
  return new Set(rows.map((row) => row.productId));
}

export async function countWishlistItems(userId: string | null): Promise<number> {
  if (!userId) return 0;
  return prisma.wishlistItem.count({ where: { userId } });
}

/** Toggle one product in the user's wishlist. Only ACTIVE products can be added. */
export async function toggleWishlist(userId: string, productId: string): Promise<ToggleResult> {
  const existing = await prisma.wishlistItem.findUnique({
    where: { userId_productId: { userId, productId } },
    select: { id: true },
  });
  if (existing) {
    await prisma.wishlistItem.delete({ where: { id: existing.id } });
    return { ok: true, wishlisted: false };
  }

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { status: true },
  });
  if (!product) return { ok: false, reason: 'not-found' };
  if (product.status !== 'ACTIVE') return { ok: false, reason: 'unavailable' };

  await prisma.wishlistItem.create({ data: { userId, productId } });
  return { ok: true, wishlisted: true };
}

/** Remove without toggling semantics; scoped to the owner. */
export async function removeFromWishlist(userId: string, productId: string): Promise<boolean> {
  const deleted = await prisma.wishlistItem.deleteMany({ where: { userId, productId } });
  return deleted.count === 1;
}

export async function loadWishlist(userId: string): Promise<WishlistEntry[]> {
  const items = await prisma.wishlistItem.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      product: {
        include: {
          category: { select: { name: true } },
          variants: { select: { stock: true } },
        },
      },
    },
  });

  const ids = items.map((item) => item.productId);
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
    ratings.map((row) => [row.productId, { rating: row._avg.rating ?? 0, count: row._count._all }]),
  );

  return items.map((item) => {
    const stock = item.product.variants.reduce((sum, v) => sum + v.stock, 0);
    const agg = ratingById.get(item.productId);
    return {
      productId: item.productId,
      slug: item.product.slug,
      title: item.product.title,
      brand: item.product.brand,
      categoryName: item.product.category.name,
      price: item.product.basePrice,
      compareAtPrice: item.product.compareAtPrice,
      image: item.product.images[0] ?? null,
      rating: agg?.rating ?? 0,
      reviewCount: agg?.count ?? 0,
      stock,
      inStock: stock > 0,
      available: item.product.status === 'ACTIVE',
    };
  });
}

