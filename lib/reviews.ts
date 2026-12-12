import { prisma } from './prisma';
import { validateReviewInput } from './review-input';

export type CreateReviewResult =
  | { ok: true; reviewId: string }
  | { ok: false; reason: 'invalid-rating' | 'invalid-title' | 'invalid-body' | 'not-eligible' | 'already-reviewed' };

/**
 * Create a review for one order item. Eligibility is verified here, not by
 * the caller: the item must belong to the user's DELIVERED order and must
 * not already have a review (`orderItemId` is unique in the schema too).
 */
export async function createReview(
  userId: string,
  input: { orderItemId: string; rating: unknown; title?: unknown; body?: unknown },
): Promise<CreateReviewResult> {
  const validated = validateReviewInput(input);
  if (!validated.ok) return validated;

  const item = await prisma.orderItem.findFirst({
    where: { id: input.orderItemId, order: { userId, status: 'DELIVERED' } },
    include: { review: { select: { id: true } } },
  });
  if (!item) return { ok: false, reason: 'not-eligible' };
  if (item.review) return { ok: false, reason: 'already-reviewed' };

  const review = await prisma.review.create({
    data: {
      productId: item.productId,
      userId,
      orderItemId: item.id,
      rating: validated.value.rating,
      title: validated.value.title,
      body: validated.value.body,
    },
    select: { id: true },
  });
  return { ok: true, reviewId: review.id };
}

/** The user's latest delivered, not-yet-reviewed item for a product, if any. */
export async function findReviewableItemId(userId: string, productId: string): Promise<string | null> {
  const item = await prisma.orderItem.findFirst({
    where: {
      productId,
      order: { userId, status: 'DELIVERED' },
      review: { is: null },
    },
    orderBy: { order: { createdAt: 'desc' } },
    select: { id: true },
  });
  return item?.id ?? null;
}

/** Admin moderation: hide or restore a review (hidden reviews leave all aggregates). */
export async function setReviewVisible(reviewId: string, visible: boolean): Promise<boolean> {
  const updated = await prisma.review.updateMany({
    where: { id: reviewId },
    data: { isVisible: visible },
  });
  return updated.count === 1;
}
