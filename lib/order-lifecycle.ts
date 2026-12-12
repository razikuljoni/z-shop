import type { OrderStatus, PaymentStatus } from '../prisma/generated/client';

/**
 * Forward-only order lifecycle. Delivered/cancelled/returned are terminal
 * here; returns handling is a later phase. Cancel is only possible before
 * shipment, when stock can be restored cleanly.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_CONFIRMATION: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  RETURNED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from];
}

/**
 * COD cash is collected on delivery, so a delivered COD order is PAID.
 * Other transitions leave payment status unchanged (UNPAID until delivery).
 */
export function paymentStatusFor(
  to: OrderStatus,
  paymentMethod: string,
  current: PaymentStatus,
): PaymentStatus {
  if (to === 'DELIVERED' && paymentMethod === 'COD') return 'PAID';
  return current;
}

/** Only delivered orders can be returned (handled by lib/returns.ts, not the admin transition table). */
export function canRequestReturn(status: OrderStatus): boolean {
  return status === 'DELIVERED';
}

/** An approved COD return refunds the cash collected at delivery. */
export function paymentStatusOnReturn(paymentMethod: string, current: PaymentStatus): PaymentStatus {
  return paymentMethod === 'COD' && current === 'PAID' ? 'REFUNDED' : current;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: 'Pending confirmation',
  CONFIRMED: 'Confirmed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
};

export const NEXT_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Confirm',
  SHIPPED: 'Mark shipped',
  DELIVERED: 'Mark delivered',
  CANCELLED: 'Cancel order',
};
