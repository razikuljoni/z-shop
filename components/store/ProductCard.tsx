import Image from 'next/image';
import Link from 'next/link';
import { Banknote, Star } from 'lucide-react';
import { formatPrice } from '@/lib/money';
import type { CatalogProduct } from '@/lib/catalog';
import { WishlistToggle } from './WishlistToggle';
import { CardAddToCart } from './CardAddToCart';

export function ProductCard({ product, wishlisted = false }: { product: CatalogProduct; wishlisted?: boolean }) {
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-card shadow-soft transition-shadow hover:shadow-lift">
      <div className="absolute right-2 top-2 z-20">
        <WishlistToggle productId={product.id} wishlisted={wishlisted} />
      </div>

      <Link href={`/products/${product.slug}`} className="flex flex-1 flex-col focus-visible:outline-none">
        <div className="relative aspect-square overflow-hidden bg-surface-muted">
          {product.image ? (
            <Image
              src={product.image}
              alt={product.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={`object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                product.inStock ? '' : 'opacity-60 grayscale'
              }`}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-4xl font-bold text-line-strong">
              {product.title.charAt(0)}
            </div>
          )}

          {discount > 0 && product.inStock && (
            <span className="absolute left-2 top-2 rounded-full bg-danger px-2 py-0.5 text-[11px] font-semibold text-white">
              -{discount}%
            </span>
          )}
          {!product.inStock && (
            <span className="absolute bottom-2 left-2 rounded-full bg-ink px-2.5 py-1 text-[11px] font-semibold text-white">
              Out of stock
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1.5 p-3">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted">
            {product.brand ?? product.categoryName}
          </p>
          <h3 className="line-clamp-2 min-h-[2.6em] text-sm font-semibold leading-snug text-ink group-hover:text-primary">
            {product.title}
          </h3>

          {product.reviewCount > 0 && (
            <div className="flex items-center gap-1 text-xs text-muted">
              <Star size={13} className="fill-marigold text-marigold" aria-hidden="true" />
              <span className="font-semibold text-body">{product.rating.toFixed(1)}</span>
              <span>({product.reviewCount})</span>
            </div>
          )}

          <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-1">
            <span className="text-base font-bold tabular-nums text-ink sm:text-lg">{formatPrice(product.price)}</span>
            {product.compareAtPrice && product.compareAtPrice > product.price && (
              <>
                <span className="text-xs text-muted line-through tabular-nums">
                  {formatPrice(product.compareAtPrice)}
                </span>
                <span className="text-xs font-semibold text-danger">-{discount}%</span>
              </>
            )}
          </div>

          {product.inStock && (
            <p className="flex items-center gap-1 text-[11px] text-muted">
              <Banknote size={13} className="text-success" aria-hidden="true" /> Cash on delivery
            </p>
          )}
        </div>
      </Link>

      <div className="p-3 pt-0">
        <CardAddToCart
          variantId={product.defaultVariantId ?? null}
          productTitle={product.title}
          inStock={product.inStock}
        />
      </div>
    </article>
  );
}
