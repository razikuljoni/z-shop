import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { setReviewVisibilityAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin reviews',
  robots: { index: false, follow: false },
};

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission('reviews:moderate', { page: true });
  const { error, notice } = await searchParams;
  const reviews = await prisma.review.findMany({
    orderBy: { createdAt: 'desc' },
    take: 150,
    include: {
      product: { select: { id: true, title: true, slug: true } },
      user: { select: { name: true, email: true } },
    },
  });

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-ink">Reviews</h2>
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">Could not update this review.</p>}
      {notice && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">Review visibility updated.</p>}

      {reviews.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-sm text-body">No reviews yet. Only delivered buyers can leave one.</p>
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => (
            <article key={review.id} className="rounded-xl border border-line bg-card p-4 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/products/${review.product.slug}`} target="_blank" className="font-semibold text-primary hover:underline">
                    {review.product.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {review.user.name ?? review.user.email} · {review.rating}/5 · {review.createdAt.toLocaleString('en-BD', { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </div>
                <span className={review.isVisible ? 'rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success' : 'rounded-full bg-surface-muted px-2 py-0.5 text-xs font-semibold text-muted'}>
                  {review.isVisible ? 'Visible' : 'Hidden'}
                </span>
              </div>
              {review.title && <p className="mt-2 font-semibold text-ink">{review.title}</p>}
              <p className="mt-1 whitespace-pre-line text-sm text-body">{review.body}</p>
              <form action={setReviewVisibilityAction} className="mt-3">
                <input type="hidden" name="reviewId" value={review.id} />
                <input type="hidden" name="visible" value={review.isVisible ? 'false' : 'true'} />
                <button type="submit" className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:border-primary">
                  {review.isVisible ? 'Hide review' : 'Show review'}
                </button>
              </form>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
