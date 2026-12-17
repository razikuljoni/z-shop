import { prisma } from './prisma';
import { CALL_OUTCOMES, ORDER_STATUS_LABEL, canTransition, paymentStatusFor, type CallOutcome } from './order-lifecycle';
import type { OrderStatus } from '../prisma/generated/client';
import type { AuditActor } from './audit';

export type TransitionResult =
  | { ok: true; status: OrderStatus }
  | { ok: false; reason: 'not-found' | 'invalid-transition' };

interface TransitionOptions {
  actor?: AuditActor;
  reason?: string;
}

/**
 * Apply one admin status transition in a transaction. The status update is
 * guarded by the expected current status so double-clicks and concurrent
 * admins cannot apply the same transition twice. Cancellation and RTO restore
 * stock/coupon exactly once; COD delivery marks PAID and stamps paidAt.
 */
export async function transitionOrder(
  orderId: string,
  to: OrderStatus,
  options: TransitionOptions = {},
): Promise<TransitionResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: { select: { variantId: true, quantity: true } } },
    });
    if (!order) return { ok: false, reason: 'not-found' } as TransitionResult;
    if (!canTransition(order.status, to)) return { ok: false, reason: 'invalid-transition' } as TransitionResult;

    const paymentStatus = paymentStatusFor(to, order.paymentMethod, order.paymentStatus);
    const paidAt = to === 'DELIVERED' && paymentStatus === 'PAID' && !order.paidAt ? new Date() : order.paidAt;
    const restoresStock = to === 'CANCELLED' || to === 'RETURNED_TO_STORE';

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: to, paymentStatus, paidAt },
    });
    if (updated.count !== 1) return { ok: false, reason: 'invalid-transition' } as TransitionResult;

    if (restoresStock) {
      for (const item of order.items) {
        if (item.variantId) {
          await tx.variant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }
      if (order.couponId) {
        await tx.coupon.updateMany({
          where: { id: order.couponId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
    }

    await tx.orderEvent.create({
      data: {
        orderId,
        type: 'STATUS_CHANGE',
        fromStatus: order.status,
        toStatus: to,
        message:
          options.reason?.trim().slice(0, 500) ||
          `${ORDER_STATUS_LABEL[order.status]} → ${ORDER_STATUS_LABEL[to]}`,
        actorId: options.actor?.id,
        actorEmail: options.actor?.email,
      },
    });

    return { ok: true, status: to } as TransitionResult;
  });
}

export async function addOrderNote(orderId: string, note: unknown, actor: AuditActor): Promise<boolean> {
  const message = typeof note === 'string' ? note.trim().slice(0, 1000) : '';
  if (!message) return false;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } });
  if (!order) return false;
  await prisma.orderEvent.create({
    data: { orderId, type: 'NOTE', message, actorId: actor.id, actorEmail: actor.email },
  });
  return true;
}

export async function recordCallOutcome(
  orderId: string,
  outcome: unknown,
  note: unknown,
  actor: AuditActor,
): Promise<boolean> {
  if (typeof outcome !== 'string' || !(outcome in CALL_OUTCOMES)) return false;
  const label = CALL_OUTCOMES[outcome as CallOutcome];
  const detail = typeof note === 'string' ? note.trim().slice(0, 500) : '';
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } });
  if (!order) return false;
  await prisma.orderEvent.create({
    data: {
      orderId,
      type: 'CALL_OUTCOME',
      message: detail ? `${label} — ${detail}` : label,
      actorId: actor.id,
      actorEmail: actor.email,
    },
  });
  return true;
}

export async function updateOrderFulfilment(
  orderId: string,
  input: { courierName: string; trackingNumber: string },
  actor: AuditActor,
): Promise<boolean> {
  const courierName = input.courierName.trim().slice(0, 80) || null;
  const trackingNumber = input.trackingNumber.trim().slice(0, 80) || null;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true } });
  if (!order) return false;
  await prisma.$transaction([
    prisma.order.update({ where: { id: orderId }, data: { courierName, trackingNumber } }),
    prisma.orderEvent.create({
      data: {
        orderId,
        type: 'FULFILMENT',
        message: `Courier ${courierName ?? '—'} · Tracking ${trackingNumber ?? '—'}`,
        actorId: actor.id,
        actorEmail: actor.email,
      },
    }),
  ]);
  return true;
}
