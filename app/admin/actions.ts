'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { transitionOrder } from '@/lib/admin-orders';
import { setReviewVisible } from '@/lib/reviews';
import { approveReturn, rejectReturn } from '@/lib/returns';
import { notifyOrderStatus, notifyReturnDecided } from '@/lib/order-notifications';
import { prisma } from '@/lib/prisma';
import type { OrderStatus, ProductStatus } from '../../prisma/generated/client';

export async function setProductStatus(formData: FormData) {
  await requireAdmin();

  const productId = String(formData.get('productId') ?? '');
  const status = String(formData.get('status') ?? '');
  if (!productId) throw new Error('Product is required');
  if (status !== 'ACTIVE' && status !== 'DRAFT') throw new Error('Invalid product status');

  await prisma.product.update({
    where: { id: productId },
    data: { status: status as ProductStatus },
  });

  revalidatePath('/');
  revalidatePath('/admin');
}

const ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
];

export async function setOrderStatus(formData: FormData) {
  await requireAdmin();

  const orderId = String(formData.get('orderId') ?? '');
  const status = String(formData.get('status') ?? '') as OrderStatus;
  if (!orderId || !ORDER_STATUSES.includes(status)) {
    redirect('/admin?error=invalid-transition');
  }

  const result = await transitionOrder(orderId, status);
  if (!result.ok) {
    redirect(`/admin?error=${encodeURIComponent(result.reason)}`);
  }

  await notifyOrderStatus(orderId);

  revalidatePath('/admin');
  revalidatePath('/account/orders');
}

export async function setReviewVisibility(formData: FormData) {
  await requireAdmin();

  const reviewId = String(formData.get('reviewId') ?? '');
  const visible = String(formData.get('visible') ?? '');
  if (!reviewId || (visible !== 'true' && visible !== 'false')) {
    redirect('/admin?error=invalid-transition');
  }

  const done = await setReviewVisible(reviewId, visible === 'true');
  if (!done) redirect('/admin?error=not-found');

  revalidatePath('/admin');
  revalidatePath('/', 'layout');
}

export async function approveReturnAction(formData: FormData) {
  await requireAdmin();
  const returnId = String(formData.get('returnId') ?? '');
  if (!returnId) redirect('/admin?error=not-found');

  const result = await approveReturn(returnId);
  if (!result.ok) redirect(`/admin?error=${encodeURIComponent(result.reason)}`);

  await notifyReturnDecided(returnId);
  revalidatePath('/admin');
  revalidatePath('/account/orders');
}

export async function rejectReturnAction(formData: FormData) {
  await requireAdmin();
  const returnId = String(formData.get('returnId') ?? '');
  if (!returnId) redirect('/admin?error=not-found');

  const result = await rejectReturn(returnId);
  if (!result.ok) redirect(`/admin?error=${encodeURIComponent(result.reason)}`);

  await notifyReturnDecided(returnId);

  revalidatePath('/admin');
  revalidatePath('/account/orders');
}
