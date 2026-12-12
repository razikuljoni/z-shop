'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { createReview } from '@/lib/reviews';

function text(formData: FormData, key: string, max = 2000): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

/** Submit a verified-purchase review, then return to the product's review section. */
export async function createReviewAction(formData: FormData) {
  const user = await requireAccountUser();

  const productSlug = text(formData, 'productSlug', 120);
  const orderItemId = text(formData, 'orderItemId', 64);
  const back = productSlug ? `/products/${productSlug}` : '/account/orders';
  if (!productSlug || !orderItemId) redirect(back);

  const ratingRaw = text(formData, 'rating', 10);
  const result = await createReview(user.id, {
    orderItemId,
    rating: Number(ratingRaw),
    title: text(formData, 'title', 120) || undefined,
    body: text(formData, 'body', 2000),
  });

  if (!result.ok) {
    redirect(`${back}?reviewError=${encodeURIComponent(result.reason)}#reviews`);
  }

  revalidatePath(back);
  redirect(`${back}#reviews`);
}
