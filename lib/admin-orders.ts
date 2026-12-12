import { prisma } from './prisma';
import { canTransition, paymentStatusFor } from './order-lifecycle';
import type { OrderStatus } from '../prisma/generated/client';

export type TransitionResult =
  | { ok: true; status: OrderStatus }
  | { ok: false; reason: 'not-found' | 'invalid-transition' };

/**
 * Apply one admin status transition in a transaction.
 *
 * The status column update is guarded by the expected current status
 * (`where: { id, status: from }`), so a double-click or concurrent admin
 * cannot apply the same transition twice — which matters most for CANCELLED,
 * where stock restore and coupon release must happen exactly once.
 *
 * Cancellation (only reachable pre-shipment) restores variant stock and
 * releases the coupon use. Delivery of a COD order marks it PAID.
 */
export async function transitionOrder(orderId: string, to: OrderStatus): Promise<TransitionResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: { select: { variantId: true, quantity: true } } },
    });
    if (!order) return { ok: false, reason: 'not-found' } as TransitionResult;
    if (!canTransition(order.status, to)) return { ok: false, reason: 'invalid-transition' } as TransitionResult;

    const paymentStatus = paymentStatusFor(to, order.paymentMethod, order.paymentStatus);

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: to, paymentStatus },
    });
    if (updated.count !== 1) return { ok: false, reason: 'invalid-transition' } as TransitionResult;

    if (to === 'CANCELLED') {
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

    return { ok: true, status: to } as TransitionResult;
  });
}
