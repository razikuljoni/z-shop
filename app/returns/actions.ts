'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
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

  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: user.id },
    select: { orderNumber: true },
  });
  if (!order) redirect('/account/orders?error=not-found');
  const detail = `/account/orders/${encodeURIComponent(order.orderNumber)}`;

  const result = await requestReturn(user.id, orderId, text(formData, 'reason'));
  const target = result.ok
    ? `${detail}?notice=return-requested`
    : `${detail}?error=${encodeURIComponent(result.reason)}`;

  revalidatePath('/account/orders');
  revalidatePath(detail);
  redirect(target);
}
