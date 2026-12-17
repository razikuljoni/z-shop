'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { setReviewVisible } from '@/lib/reviews';
import { writeAudit } from '@/lib/audit';

export async function setReviewVisibilityAction(formData: FormData) {
  const user = await requirePermission('reviews:moderate');
  const reviewId = String(formData.get('reviewId') ?? '').trim();
  const visible = String(formData.get('visible') ?? '');
  if (!reviewId || (visible !== 'true' && visible !== 'false')) redirect('/admin/reviews?error=invalid-input');

  const done = await setReviewVisible(reviewId, visible === 'true');
  if (!done) redirect('/admin/reviews?error=not-found');
  await writeAudit(user, visible === 'true' ? 'review.unhide' : 'review.hide', 'Review', reviewId);
  revalidatePath('/admin/reviews');
  revalidatePath('/', 'layout');
  redirect('/admin/reviews?notice=updated');
}
