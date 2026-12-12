import { prisma } from './prisma';
import { buildOrderPlacedEmail, buildOrderStatusEmail, sendEmail, type OrderEmailData } from './email';
import { ORDER_STATUS_LABEL } from './order-lifecycle';

async function loadOrderEmailData(orderId: string, statusLabel?: string): Promise<{ to: string | null; data: OrderEmailData } | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      user: { select: { email: true } },
      items: { select: { title: true, variantName: true, quantity: true, lineTotal: true } },
    },
  });
  if (!order) return null;
  return {
    to: order.user?.email ?? null,
    data: {
      orderNumber: order.orderNumber,
      total: order.total,
      discount: order.discount,
      deliveryCharge: order.deliveryCharge,
      subtotal: order.subtotal,
      items: order.items,
      shippingName: order.shippingName,
      shippingCity: order.shippingCity,
      statusLabel,
    },
  };
}

/** Call AFTER the placing transaction commits. Best-effort: never throws. */
export async function notifyOrderPlaced(orderId: string): Promise<void> {
  try {
    const loaded = await loadOrderEmailData(orderId);
    if (!loaded) return;
    await sendEmail({ to: loaded.to, ...buildOrderPlacedEmail(loaded.data) });
  } catch (error) {
    console.warn('[email] order-placed notification failed:', error instanceof Error ? error.message : error);
  }
}

/** Call AFTER an admin status transition commits. Best-effort: never throws. */
export async function notifyOrderStatus(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
    if (!order) return;
    const loaded = await loadOrderEmailData(orderId, ORDER_STATUS_LABEL[order.status]);
    if (!loaded) return;
    await sendEmail({ to: loaded.to, ...buildOrderStatusEmail(loaded.data) });
  } catch (error) {
    console.warn('[email] order-status notification failed:', error instanceof Error ? error.message : error);
  }
}

/** Return approved/rejected notice, addressed by ReturnRequest id. Best-effort: never throws. */
export async function notifyReturnDecided(returnRequestId: string): Promise<void> {
  try {
    const request = await prisma.returnRequest.findUnique({
      where: { id: returnRequestId },
      select: { orderId: true, status: true },
    });
    if (!request) return;
    const loaded = await loadOrderEmailData(request.orderId);
    if (!loaded) return;
    const approved = request.status === 'APPROVED';
    const data: OrderEmailData = {
      ...loaded.data,
      statusLabel: approved ? 'Return approved — refund on its way' : 'Return request reviewed',
      paymentNote: approved
        ? 'Your return is approved. Any cash paid will be refunded on pickup/return confirmation.'
        : undefined,
    };
    await sendEmail({ to: loaded.to, ...buildOrderStatusEmail(data) });
  } catch (error) {
    console.warn('[email] return notification failed:', error instanceof Error ? error.message : error);
  }
}
