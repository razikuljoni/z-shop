'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { transitionOrder } from '@/lib/admin-orders';
import { notifyOrderStatus } from '@/lib/order-notifications';
import { prisma } from '@/lib/prisma';
import { addItem } from '@/lib/cart';
import { MAX_QUANTITY_PER_LINE } from '@/lib/cart-pricing';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

/** Customer cancels their own order only while it has not shipped. */
export async function cancelOrderAction(formData: FormData) {
  const user = await requireAccountUser('/account/orders');
  const orderId = text(formData, 'orderId', 64);
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId: user.id },
    select: { id: true, orderNumber: true, status: true },
  });
  if (!order) redirect('/account/orders?error=not-found');
  const target = `/account/orders/${encodeURIComponent(order.orderNumber)}`;
  if (order.status !== 'PENDING_CONFIRMATION' && order.status !== 'CONFIRMED') {
    redirect(`${target}?error=not-cancellable`);
  }

  const result = await transitionOrder(order.id, 'CANCELLED');
  if (!result.ok) redirect(`${target}?error=not-cancellable`);
  revalidatePath('/account/orders');
  revalidatePath('/admin');
  revalidatePath('/', 'layout');
  await notifyOrderStatus(order.id);
  redirect(`${target}?notice=cancelled`);
}

/** Re-add available lines from a past order into the signed-in user's cart. */
export async function reorderAction(formData: FormData) {
  const user = await requireAccountUser('/account/orders');
  const orderNumber = text(formData, 'orderNumber', 64);
  const order = await prisma.order.findFirst({
    where: { orderNumber, userId: user.id },
    include: {
      items: {
        include: {
          product: { select: { status: true } },
          variant: { select: { id: true, stock: true } },
        },
      },
    },
  });
  if (!order) redirect('/account/orders?error=not-found');

  let added = 0;
  let skipped = 0;
  for (const item of order.items) {
    const available = item.product.status === 'ACTIVE' && item.variant && item.variant.stock > 0;
    if (!available || !item.variant) {
      skipped += 1;
      continue;
    }
    const quantity = Math.min(item.quantity, item.variant.stock, MAX_QUANTITY_PER_LINE);
    const result = await addItem(user.id, item.variant.id, quantity);
    if (result.ok) added += 1;
    else skipped += 1;
  }
  revalidatePath('/cart');
  revalidatePath('/', 'layout');
  redirect(`/cart?reordered=${added}&skipped=${skipped}`);
}
