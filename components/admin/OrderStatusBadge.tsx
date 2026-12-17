import { ORDER_STATUS_LABEL } from '@/lib/order-lifecycle';
import type { OrderStatus } from '../../prisma/generated/client';
import { cn } from '@/lib/utils';

const TONES: Record<OrderStatus, string> = {
  PENDING_CONFIRMATION: 'bg-warning-soft text-warning',
  CONFIRMED: 'bg-info-soft text-info',
  PACKED: 'bg-info-soft text-info',
  SHIPPED: 'bg-primary-soft text-primary',
  OUT_FOR_DELIVERY: 'bg-primary-soft text-primary',
  DELIVERED: 'bg-success-soft text-success',
  DELIVERY_FAILED: 'bg-danger-soft text-danger',
  RETURNED_TO_STORE: 'bg-surface-muted text-muted',
  CANCELLED: 'bg-danger-soft text-danger',
  RETURNED: 'bg-surface-muted text-muted',
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={cn('inline-flex rounded-full px-2.5 py-1 text-xs font-semibold', TONES[status])}>
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}
