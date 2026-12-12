import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAccountUser } from '@/lib/auth';
import { loadWishlist } from '@/lib/wishlist';
import { ProductCard } from '@/components/store/ProductCard';
import { removeWishlistAction } from '@/app/wishlist/actions';

export const metadata: Metadata = {
  title: 'Wishlist',
  robots: { index: false, follow: false },
};

export default async function WishlistPage() {
  const user = await requireAccountUser();
  const entries = await loadWishlist(user.id);

  return (
    <div>
      <h2 className="font-bold">Wishlist</h2>
      {entries.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-6 text-sm text-gray-600 dark:text-gray-400">
          <p>Nothing saved yet.</p>
          <p className="mt-1">Tap the heart on any product to keep it here.</p>
          <Link href="/search" className="mt-3 inline-block font-semibold text-amber-700 dark:text-amber-400">
            Browse products
          </Link>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry) => (
            <li key={entry.productId} className="space-y-2">
              <ProductCard
                wishlisted
                product={{
                  id: entry.productId,
                  slug: entry.slug,
                  title: entry.title,
                  brand: entry.brand,
                  categoryName: entry.categoryName,
                  categorySlug: '',
                  price: entry.price,
                  compareAtPrice: entry.compareAtPrice,
                  image: entry.image,
                  rating: entry.rating,
                  reviewCount: entry.reviewCount,
                  stock: entry.stock,
                  inStock: entry.available && entry.inStock,
                }}
              />
              {!entry.available && (
                <p className="text-xs font-bold text-red-700 dark:text-red-400">No longer available.</p>
              )}
              <form action={removeWishlistAction}>
                <input type="hidden" name="productId" value={entry.productId} />
                <button
                  type="submit"
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:border-red-400 dark:border-red-900 dark:text-red-400"
                >
                  Remove from wishlist
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
