import type { OrderStatus } from '../prisma/generated/client';

/**
 * Forward-only fulfilment lifecycle:
 * pending → confirmed → packed → shipped → out_for_delivery → delivered
 * Delivery failures can be retried or returned to store. Cancel is only
 * allowed before shipment. Returns after delivery go through lib/returns.ts.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_CONFIRMATION: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERY_FAILED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERY_FAILED: ['OUT_FOR_DELIVERY', 'RETURNED_TO_STORE'],
  DELIVERED: [],
  RETURNED_TO_STORE: [],
  CANCELLED: [],
  RETURNED: [],
};

export const ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDING_CONFIRMATION',
  'CONFIRMED',
  'PACKED',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNED_TO_STORE',
  'CANCELLED',
  'RETURNED',
];

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from];
}

/**
 * COD cash is collected on delivery, so a delivered COD order is PAID.
 * Other transitions leave payment status unchanged.
 */
export function paymentStatusFor(
  to: OrderStatus,
  paymentMethod: string,
  current: PaymentStatusLike,
): PaymentStatusLike {
  if (to === 'DELIVERED' && paymentMethod === 'COD') return 'PAID';
  return current;
}

type PaymentStatusLike = 'UNPAID' | 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

/** Only delivered orders can be returned (handled by lib/returns.ts, not the admin transition table). */
export function canRequestReturn(status: OrderStatus): boolean {
  return status === 'DELIVERED';
}

/** An approved return refunds whatever was actually collected (COD cash or online payment). */
export function paymentStatusOnReturn(_paymentMethod: string, current: PaymentStatusLike): PaymentStatusLike {
  return current === 'PAID' ? 'REFUNDED' : current;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: 'Pending confirmation',
  CONFIRMED: 'Confirmed',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  DELIVERY_FAILED: 'Delivery failed',
  RETURNED_TO_STORE: 'Returned to store',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
};

export const NEXT_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Confirm',
  PACKED: 'Mark packed',
  SHIPPED: 'Mark shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Mark delivered',
  DELIVERY_FAILED: 'Delivery failed',
  RETURNED_TO_STORE: 'Returned to store',
  CANCELLED: 'Cancel order',
};

export const CALL_OUTCOMES = {
  confirmed: 'Customer confirmed by phone',
  no_answer: 'No answer',
  wrong_number: 'Wrong number',
  callback: 'Callback requested',
  cancel_requested: 'Customer requested cancellation',
} as const;

export type CallOutcome = keyof typeof CALL_OUTCOMES;
