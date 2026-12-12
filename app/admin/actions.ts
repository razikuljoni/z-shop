'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { transitionOrder } from '@/lib/admin-orders';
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

  revalidatePath('/admin');
  revalidatePath('/account/orders');
}
