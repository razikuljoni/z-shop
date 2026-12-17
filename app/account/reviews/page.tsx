import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { RatingStars } from '@/components/store/ReviewSection';
import { buttonVariants } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'My reviews',
  robots: { index: false, follow: false },
};

export default async function MyReviewsPage() {
  const user = await requireAccountUser('/account/reviews');
  const reviews = await prisma.review.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    include: { product: { select: { title: true, slug: true } } },
  });

  return (
    <div>
      <h2 className="text-lg font-semibold text-ink">My reviews</h2>
      {reviews.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-card p-8 text-center text-sm text-muted">
          <p className="font-medium text-ink">No reviews yet.</p>
          <p className="mt-1">After your order is delivered, you can review each item from your order details.</p>
          <Link href="/account/orders" className={buttonVariants({ variant: 'primary', size: 'md', className: 'mt-4' })}>
            View orders
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-4">
          {reviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-line bg-card p-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link href={`/products/${review.product.slug}#reviews`} className="font-semibold text-ink hover:text-primary hover:underline">
                    {review.product.title}
                  </Link>
                  <p className="mt-1 text-xs text-muted">
                    {review.createdAt.toLocaleDateString('en-BD', { dateStyle: 'medium' })}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {!review.isVisible && <Badge variant="warning">Hidden by moderation</Badge>}
                  <RatingStars rating={review.rating} />
                </div>
              </div>
              {review.title && <h3 className="mt-3 text-sm font-semibold text-ink">{review.title}</h3>}
              <p className="mt-1 whitespace-pre-line text-sm text-body">{review.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
