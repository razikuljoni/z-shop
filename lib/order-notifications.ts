import { prisma } from './prisma';
import { emailConfigured, buildAdminNewOrderEmail, buildOrderPlacedEmail, buildOrderStatusEmail, sendEmail, type OrderEmailData } from './email';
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
    to: order.contactEmail ?? order.user?.email ?? null,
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
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { status: true, user: { select: { notifyOrderUpdates: true } } },
    });
    if (!order || order.user?.notifyOrderUpdates === false) return;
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
      select: { orderId: true, status: true, order: { select: { user: { select: { notifyOrderUpdates: true } } } } },
    });
    if (!request || request.order.user?.notifyOrderUpdates === false) return;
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


/** Admin alert for every new order; sent to ADMIN_NOTIFY_EMAIL and/or admin users. Best-effort. */
export async function notifyAdminOrderPlaced(orderId: string): Promise<void> {
  try {
    const [order, admins] = await Promise.all([
      prisma.order.findUnique({
        where: { id: orderId },
        include: { items: { select: { title: true, variantName: true, quantity: true, lineTotal: true } } },
      }),
      prisma.user.findMany({ where: { role: 'ADMIN' }, select: { email: true } }),
    ]);
    if (!order || !emailConfigured()) return;
    const recipients = new Set<string>([
      ...admins.map((admin) => admin.email),
      ...(process.env.ADMIN_NOTIFY_EMAIL ?? '').split(',').map((email) => email.trim()).filter(Boolean),
    ]);
    if (recipients.size === 0) return;
    const email = buildAdminNewOrderEmail({
      orderNumber: order.orderNumber,
      total: order.total,
      discount: order.discount,
      deliveryCharge: order.deliveryCharge,
      subtotal: order.subtotal,
      items: order.items,
      shippingName: order.shippingName,
      shippingCity: order.shippingCity,
      paymentNote: `${order.paymentMethod === 'COD' ? 'Cash on delivery' : 'Online payment'} · ${order.shippingPhone} · ${order.shippingAddress}`,
    });
    for (const to of recipients) await sendEmail({ to, ...email });
  } catch (error) {
    console.warn('[email] admin order notification failed:', error instanceof Error ? error.message : error);
  }
}
