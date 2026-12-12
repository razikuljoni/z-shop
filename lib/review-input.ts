export interface ReviewInput {
  rating: number;
  title: string | null;
  body: string;
}

export type ReviewInputResult =
  | { ok: true; value: ReviewInput }
  | { ok: false; reason: 'invalid-rating' | 'invalid-title' | 'invalid-body' };

/** Pure input rules for a review; the purchase check lives in lib/reviews.ts. */
export function validateReviewInput(input: {
  rating: unknown;
  title?: unknown;
  body?: unknown;
}): ReviewInputResult {
  const rating = typeof input.rating === 'number' ? input.rating : Number(input.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { ok: false, reason: 'invalid-rating' };
  }

  const titleRaw = typeof input.title === 'string' ? input.title.trim() : '';
  if (titleRaw.length > 120) return { ok: false, reason: 'invalid-title' };

  const body = typeof input.body === 'string' ? input.body.trim() : '';
  if (body.length < 3 || body.length > 2000) return { ok: false, reason: 'invalid-body' };

  return { ok: true, value: { rating, title: titleRaw || null, body } };
}
