'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { addOrderNote, recordCallOutcome, transitionOrder, updateOrderFulfilment } from '@/lib/admin-orders';
import { ORDER_STATUSES } from '@/lib/order-lifecycle';
import { notifyOrderStatus } from '@/lib/order-notifications';
import { writeAudit } from '@/lib/audit';
import type { OrderStatus } from '../../../prisma/generated/client';

function text(formData: FormData, key: string, max = 500): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function orderPath(orderId: string): string {
  return `/admin/orders/${encodeURIComponent(orderId)}`;
}

export async function setOrderStatusAction(formData: FormData) {
  const orderId = text(formData, 'orderId', 64);
  const statusRaw = text(formData, 'status', 40) as OrderStatus;
  const reason = text(formData, 'reason', 500);
  const user = await requirePermission(statusRaw === 'CANCELLED' ? 'orders:cancel' : 'orders:update');
  if (!orderId || !(ORDER_STATUSES as readonly string[]).includes(statusRaw)) {
    redirect('/admin/orders?error=invalid-transition');
  }

  const result = await transitionOrder(orderId, statusRaw, {
    actor: { id: user.id, email: user.email },
    reason,
  });
  if (!result.ok) redirect(`${orderPath(orderId)}?error=${encodeURIComponent(result.reason)}`);

  await writeAudit(user, 'order.status', 'Order', orderId, { status: statusRaw, reason: reason || null });
  await notifyOrderStatus(orderId);
  revalidatePath('/admin/orders');
  revalidatePath(orderPath(orderId));
  revalidatePath('/account/orders');
  redirect(`${orderPath(orderId)}?notice=status-updated`);
}

export async function addOrderNoteAction(formData: FormData) {
  const user = await requirePermission('orders:note');
  const orderId = text(formData, 'orderId', 64);
  const note = text(formData, 'note', 1000);
  if (!orderId) redirect('/admin/orders?error=not-found');
  const ok = await addOrderNote(orderId, note, { id: user.id, email: user.email });
  if (!ok) redirect(`${orderPath(orderId)}?error=invalid-input`);
  await writeAudit(user, 'order.note', 'Order', orderId);
  revalidatePath(orderPath(orderId));
  redirect(`${orderPath(orderId)}?notice=note-added`);
}

export async function recordCallOutcomeAction(formData: FormData) {
  const user = await requirePermission('orders:note');
  const orderId = text(formData, 'orderId', 64);
  const outcome = text(formData, 'outcome', 40);
  const note = text(formData, 'note', 500);
  if (!orderId) redirect('/admin/orders?error=not-found');
  const ok = await recordCallOutcome(orderId, outcome, note, { id: user.id, email: user.email });
  if (!ok) redirect(`${orderPath(orderId)}?error=invalid-input`);
  await writeAudit(user, 'order.call_outcome', 'Order', orderId, { outcome, note: note || null });
  revalidatePath(orderPath(orderId));
  redirect(`${orderPath(orderId)}?notice=call-logged`);
}

export async function updateFulfilmentAction(formData: FormData) {
  const user = await requirePermission('orders:update');
  const orderId = text(formData, 'orderId', 64);
  if (!orderId) redirect('/admin/orders?error=not-found');
  const ok = await updateOrderFulfilment(
    orderId,
    { courierName: text(formData, 'courierName', 80), trackingNumber: text(formData, 'trackingNumber', 80) },
    { id: user.id, email: user.email },
  );
  if (!ok) redirect(`${orderPath(orderId)}?error=not-found`);
  await writeAudit(user, 'order.fulfilment', 'Order', orderId, {
    courierName: text(formData, 'courierName', 80) || null,
    trackingNumber: text(formData, 'trackingNumber', 80) || null,
  });
  revalidatePath(orderPath(orderId));
  redirect(`${orderPath(orderId)}?notice=fulfilment-saved`);
}
