import { normalizeBdPhone } from './validation';
import { prisma } from './prisma';

export interface TrackingStep {
  key: string;
  label: string;
  state: 'done' | 'current' | 'upcoming';
}

const TRACK_STEPS = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered'] as const;

/** Timeline step states for a public order status. Cancelled/returned orders stop early. */
export function trackingSteps(status: string): TrackingStep[] {
  const reached =
    status === 'DELIVERED' || status === 'RETURNED'
      ? 6
      : status === 'OUT_FOR_DELIVERY' || status === 'DELIVERY_FAILED'
        ? 5
        : status === 'SHIPPED'
          ? 4
          : status === 'PACKED'
            ? 3
            : status === 'CONFIRMED'
              ? 2
              : 1;
  const halted =
    status === 'CANCELLED' || status === 'RETURNED' || status === 'RETURNED_TO_STORE' || status === 'DELIVERY_FAILED';
  return TRACK_STEPS.map((label, index) => {
    const position = index + 1;
    let state: TrackingStep['state'];
    if (position <= reached) {
      state = position === reached && !halted && status !== 'DELIVERED' ? 'current' : 'done';
    } else {
      state = 'upcoming';
    }
    return { key: `step-${position}`, label, state };
  });
}

/**
 * Public tracking lookup requires both the order number and the phone used at
 * checkout. Returns null for wrong phone and unknown orders alike.
 */
export async function trackOrder(orderNumber: string, rawPhone: string) {
  const phone = normalizeBdPhone(rawPhone);
  if (!phone || !orderNumber.trim()) return null;
  return prisma.order.findFirst({
    where: { orderNumber: orderNumber.trim().toUpperCase(), shippingPhone: phone },
    select: {
      orderNumber: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      subtotal: true,
      discount: true,
      deliveryCharge: true,
      total: true,
      shippingName: true,
      shippingCity: true,
      createdAt: true,
      items: { select: { id: true, title: true, variantName: true, quantity: true, lineTotal: true } },
    },
  });
}
