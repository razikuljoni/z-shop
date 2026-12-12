import Image from 'next/image';
import Link from 'next/link';
import { Star } from 'lucide-react';
import { formatBdt } from '@/lib/money';
import type { CatalogProduct } from '@/lib/catalog';
import { WishlistToggle } from './WishlistToggle';

export function ProductCard({ product, wishlisted = false }: { product: CatalogProduct; wishlisted?: boolean }) {
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <div className="relative group bg-white dark:bg-slate-900 rounded-xl shadow-sm hover:shadow-xl border border-gray-200 dark:border-slate-800 overflow-hidden flex flex-col hover:-translate-y-0.5 transition-all">
    <Link
      href={`/products/${product.slug}`}
      className="flex flex-col flex-1"
    >
      <div className="relative aspect-square bg-gray-50 dark:bg-slate-800 overflow-hidden">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.title}
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
            className="object-contain p-4 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-4xl font-black text-gray-300 dark:text-slate-600">
            {product.title.charAt(0)}
          </div>
        )}
        {discount >= 5 && (
          <span className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-black px-2 py-0.5 rounded">
            {discount}% OFF
          </span>
        )}
        {!product.inStock && (
          <span className="absolute inset-x-0 bottom-0 bg-gray-900/80 text-white text-[11px] font-bold text-center py-1">
            Out of stock
          </span>
        )}
      </div>

      <div className="p-3 flex flex-col gap-1 flex-1">
        <span className="text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-400 truncate">
          {product.brand ?? product.categoryName}
        </span>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 line-clamp-2 leading-snug group-hover:text-amber-600 dark:group-hover:text-amber-400">
          {product.title}
        </h3>

        <div className="flex items-center gap-1 text-xs min-h-[18px]">
          {product.reviewCount > 0 ? (
            <>
              <Star size={13} className="fill-amber-400 text-amber-400" />
              <span className="font-bold text-gray-700 dark:text-gray-300">{product.rating.toFixed(1)}</span>
              <span className="text-gray-500 dark:text-gray-400">({product.reviewCount})</span>
            </>
          ) : (
            <span className="text-gray-400 dark:text-gray-500">No reviews yet</span>
          )}
        </div>

        <div className="mt-auto pt-1 flex items-baseline gap-2 flex-wrap">
          <span className="text-base font-black text-gray-900 dark:text-white">{formatBdt(product.price)}</span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs text-gray-400 line-through">{formatBdt(product.compareAtPrice)}</span>
          )}
        </div>
      </div>
    </Link>
    <span className="absolute top-2 right-2 z-10">
      <WishlistToggle productId={product.id} wishlisted={wishlisted} />
    </span>
    </div>
  );
}
