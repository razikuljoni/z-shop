import { Star } from 'lucide-react';
import type { ProductDetailData } from '@/lib/catalog';
import { createReviewAction } from '@/app/reviews/actions';

export function RatingStars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          aria-hidden="true"
          className={star <= Math.round(rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-300 dark:text-slate-600'}
        />
      ))}
    </span>
  );
}

export function ReviewSection({
  product,
  reviewOrderItemId = null,
  reviewError,
}: {
  product: ProductDetailData;
  reviewOrderItemId?: string | null;
  reviewError?: string;
}) {
  const inputClass =
    'rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm';
  return (
    <section id="reviews" className="scroll-mt-24 space-y-4">
      <h2 className="text-xl font-black text-gray-900 dark:text-white">Customer reviews</h2>

      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-3xl font-black text-gray-900 dark:text-white">
              {product.reviewCount > 0 ? product.rating.toFixed(1) : '—'}
            </span>
            <RatingStars rating={product.rating} size={16} />
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {product.reviewCount > 0
              ? `${product.reviewCount} verified ${product.reviewCount === 1 ? 'review' : 'reviews'}`
              : 'No reviews yet'}
          </p>
        </div>

        <div className="space-y-1.5">
          {product.distribution.map((row) => (
            <div key={row.stars} className="flex items-center gap-2 text-xs">
              <span className="w-12 text-gray-600 dark:text-gray-300">{row.stars} star</span>
              <div className="h-2 flex-1 rounded-full bg-gray-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400"
                  style={{ width: `${row.percent}%` }}
                  aria-hidden="true"
                />
              </div>
              <span className="w-8 text-right text-gray-500 dark:text-gray-400">{row.count}</span>
            </div>
          ))}
        </div>
      </div>

      {reviewError && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
        >
          {reviewError}
        </p>
      )}

      {reviewOrderItemId && (
        <form
          action={createReviewAction}
          className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
        >
          <h3 className="font-bold text-gray-900 dark:text-white">Write a review</h3>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            You bought this item and your order was delivered, so your review counts as a verified purchase.
          </p>
          <input type="hidden" name="orderItemId" value={reviewOrderItemId} />
          <input type="hidden" name="productSlug" value={product.slug} />
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-[140px_1fr]">
            <label className="grid gap-1">
              <span className="font-medium">Rating</span>
              <select name="rating" required defaultValue="5" className={inputClass}>
                <option value="5">5 stars</option>
                <option value="4">4 stars</option>
                <option value="3">3 stars</option>
                <option value="2">2 stars</option>
                <option value="1">1 star</option>
              </select>
            </label>
            <label className="grid gap-1">
              <span className="font-medium">Title (optional)</span>
              <input name="title" maxLength={120} className={inputClass} />
            </label>
          </div>
          <label className="mt-3 grid gap-1 text-sm">
            <span className="font-medium">Your review</span>
            <textarea name="body" required rows={4} maxLength={2000} className={inputClass} />
          </label>
          <button
            type="submit"
            className="mt-3 rounded-lg bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            Submit review
          </button>
        </form>
      )}

      {product.reviews.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-8 text-center text-sm text-gray-600 dark:text-gray-300">
          <p className="font-bold text-gray-900 dark:text-white">No reviews yet.</p>
          <p className="mt-1">
            Reviews open only to customers with a delivered order containing this product. Nothing is invented here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {product.reviews.map((review) => (
            <li
              key={review.id}
              className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <RatingStars rating={review.rating} />
                {review.title && <span className="text-sm font-bold text-gray-900 dark:text-white">{review.title}</span>}
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {review.author} · {new Date(review.createdAt).toLocaleDateString('en-GB')}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line">{review.body}</p>
              <p className="mt-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Verified purchase · {review.helpfulCount} found this helpful
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
