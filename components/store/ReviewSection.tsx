import { Star } from 'lucide-react';
import type { ProductDetailData } from '@/lib/catalog';
import { createReviewAction } from '@/app/reviews/actions';
import { Badge } from '@/components/ui/badge';

export function RatingStars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          aria-hidden="true"
          className={star <= Math.round(rating) ? 'fill-marigold text-marigold' : 'text-line-strong'}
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
    'h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary';
  return (
    <section id="reviews" className="scroll-mt-24 space-y-4">
      <h2 className="text-xl font-bold text-ink sm:text-2xl">Customer reviews</h2>

      <div className="grid grid-cols-1 gap-6 rounded-2xl border border-line bg-card p-5 shadow-soft md:grid-cols-[220px_1fr]">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-3xl font-bold tabular-nums text-ink">
              {product.reviewCount > 0 ? product.rating.toFixed(1) : '—'}
            </span>
            <RatingStars rating={product.rating} size={16} />
          </div>
          <p className="text-[13px] text-muted">
            {product.reviewCount > 0
              ? `${product.reviewCount} verified ${product.reviewCount === 1 ? 'review' : 'reviews'}`
              : 'No reviews yet'}
          </p>
        </div>

        <div className="space-y-1.5">
          {product.distribution.map((row) => (
            <div key={row.stars} className="flex items-center gap-2 text-xs">
              <span className="w-12 text-muted">{row.stars} star</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-marigold"
                  style={{ width: `${row.percent}%` }}
                  aria-hidden="true"
                />
              </div>
              <span className="w-8 text-right tabular-nums text-muted">{row.count}</span>
            </div>
          ))}
        </div>
      </div>

      {reviewError && (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
          {reviewError}
        </p>
      )}

      {reviewOrderItemId && (
        <form
          action={createReviewAction}
          className="rounded-2xl border border-line bg-card p-5 shadow-soft"
        >
          <h3 className="font-bold text-ink">Write a review</h3>
          <p className="mt-1 text-[13px] text-muted">
            You bought this item and your order was delivered, so your review counts as a verified purchase.
          </p>
          <input type="hidden" name="orderItemId" value={reviewOrderItemId} />
          <input type="hidden" name="productSlug" value={product.slug} />
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-[160px_1fr]">
            <label className="grid gap-1.5">
              <span className="font-semibold text-ink">Rating</span>
              <select name="rating" required defaultValue="5" className={inputClass}>
                <option value="5">5 stars</option>
                <option value="4">4 stars</option>
                <option value="3">3 stars</option>
                <option value="2">2 stars</option>
                <option value="1">1 star</option>
              </select>
            </label>
            <label className="grid gap-1.5">
              <span className="font-semibold text-ink">Title (optional)</span>
              <input name="title" maxLength={120} className={inputClass} />
            </label>
          </div>
          <label className="mt-3 grid gap-1.5 text-sm">
            <span className="font-semibold text-ink">Your review</span>
            <textarea
              name="body"
              required
              rows={4}
              maxLength={2000}
              className="w-full rounded-lg border border-line-strong bg-card p-3 text-sm text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </label>
          <button
            type="submit"
            className="mt-3 inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Submit review
          </button>
        </form>
      )}

      {product.reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong p-8 text-center text-sm text-body">
          <p className="font-bold text-ink">No reviews yet.</p>
          <p className="mt-1">Reviews are only accepted from customers with a delivered order of this product.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {product.reviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-line bg-card p-4 shadow-soft">
              <div className="flex flex-wrap items-center gap-2">
                <RatingStars rating={review.rating} />
                {review.title && <span className="text-sm font-bold text-ink">{review.title}</span>}
                <span className="text-xs text-muted">
                  {review.author} · {new Date(review.createdAt).toLocaleDateString('en-GB')}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-sm text-body">{review.body}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                <Badge variant="success">Verified purchase</Badge>
                {review.helpfulCount > 0 && (
                  <span className="text-muted">{review.helpfulCount} found this helpful</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
