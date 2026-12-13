import { prisma } from './prisma';
import { canRequestReturn, paymentStatusOnReturn } from './order-lifecycle';
import { validateReturnReason } from './return-input';

export type ReturnResult =
  | { ok: true; returnId: string }
  | { ok: false; reason: 'invalid-reason' | 'not-eligible' | 'already-pending' | 'not-found' | 'invalid-state' };

/**
 * Customer asks to return a whole delivered order. One active (PENDING)
 * request per order; a REJECTED request may be followed by a new one.
 */
export async function requestReturn(
  userId: string,
  orderId: string,
  reason: unknown,
): Promise<ReturnResult> {
  const validated = validateReturnReason(reason);
  if (!validated.ok) return validated;

  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: { returnRequests: { where: { status: 'PENDING' }, select: { id: true } } },
  });
  if (!order) return { ok: false, reason: 'not-eligible' };
  if (!canRequestReturn(order.status)) return { ok: false, reason: 'not-eligible' };
  if (order.returnRequests.length > 0) return { ok: false, reason: 'already-pending' };

  const created = await prisma.returnRequest.create({
    data: { orderId: order.id, userId, reason: validated.value },
    select: { id: true },
  });
  return { ok: true, returnId: created.id };
}

/**
 * Admin approves a pending return: order DELIVERED -> RETURNED in one
 * transaction, stock restored per item, coupon use released, COD payment
 * marked REFUNDED. Guarded by expected statuses so it can apply only once.
 */
export async function approveReturn(requestId: string): Promise<ReturnResult> {
  return prisma.$transaction(async (tx) => {
    const request = await tx.returnRequest.findUnique({
      where: { id: requestId },
      include: {
        order: {
          include: { items: { select: { variantId: true, quantity: true } } },
        },
      },
    });
    if (!request) return { ok: false, reason: 'not-found' } as ReturnResult;
    if (request.status !== 'PENDING' || request.order.status !== 'DELIVERED') {
      return { ok: false, reason: 'invalid-state' } as ReturnResult;
    }

    const updatedOrder = await tx.order.updateMany({
      where: { id: request.orderId, status: 'DELIVERED' },
      data: {
        status: 'RETURNED',
        paymentStatus: paymentStatusOnReturn(request.order.paymentMethod, request.order.paymentStatus),
      },
    });
    if (updatedOrder.count !== 1) return { ok: false, reason: 'invalid-state' } as ReturnResult;

    for (const item of request.order.items) {
      if (item.variantId) {
        await tx.variant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }
    if (request.order.couponId) {
      await tx.coupon.updateMany({
        where: { id: request.order.couponId, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }

    await tx.returnRequest.update({ where: { id: requestId }, data: { status: 'APPROVED' } });
    return { ok: true, returnId: requestId } as ReturnResult;
  });
}

/** Admin rejects a pending return; the order stays DELIVERED and the customer may ask again. */
export async function rejectReturn(requestId: string, adminNote?: string): Promise<ReturnResult> {
  const updated = await prisma.returnRequest.updateMany({
    where: { id: requestId, status: 'PENDING' },
    data: { status: 'REJECTED', adminNote: adminNote?.trim().slice(0, 500) || null },
  });
  if (updated.count !== 1) {
    const exists = await prisma.returnRequest.findUnique({ where: { id: requestId }, select: { id: true } });
    return exists ? { ok: false, reason: 'invalid-state' } : { ok: false, reason: 'not-found' };
  }
  return { ok: true, returnId: requestId };
}
