'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { requestReturn } from '@/lib/returns';

function text(formData: FormData, key: string, max = 500): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

/** Customer return request from /account/orders. */
export async function requestReturnAction(formData: FormData) {
  const user = await requireAccountUser();
  const orderId = text(formData, 'orderId', 64);
  if (!orderId) redirect('/account/orders');

  const result = await requestReturn(user.id, orderId, text(formData, 'reason'));
  const target = result.ok
    ? '/account/orders'
    : `/account/orders?error=${encodeURIComponent(result.reason)}`;

  revalidatePath('/account/orders');
  redirect(target);
}
