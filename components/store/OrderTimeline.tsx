import { Check, Circle, X } from 'lucide-react';
import { trackingSteps } from '@/lib/order-tracking';
import type { OrderStatus } from '@/prisma/generated/client';
import { cn } from '@/lib/utils';

export function OrderTimeline({ status }: { status: OrderStatus }) {
  const halted = status === 'CANCELLED' || status === 'RETURNED';
  const steps = trackingSteps(status);
  return (
    <div>
      {halted && (
        <p className="mb-3 flex items-center gap-2 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
          <X size={16} aria-hidden="true" />
          {status === 'CANCELLED' ? 'This order was cancelled.' : 'This order was returned.'}
        </p>
      )}
      <ol className="grid gap-3 sm:grid-cols-5">
        {steps.map((step) => (
          <li key={step.label} className="flex items-start gap-2 sm:flex-col sm:gap-1">
            <span
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs',
                step.state === 'done' && 'border-primary bg-primary text-white',
                step.state === 'current' && 'border-primary bg-primary-soft text-primary',
                step.state === 'upcoming' && 'border-line text-muted',
              )}
              aria-hidden="true"
            >
              {step.state === 'done' ? <Check size={15} /> : step.state === 'current' ? <Circle size={10} fill="currentColor" /> : null}
            </span>
            <span
              className={cn(
                'text-sm font-medium',
                step.state === 'current' ? 'text-primary' : step.state === 'done' ? 'text-ink' : 'text-muted',
              )}
              aria-current={step.state === 'current' ? 'step' : undefined}
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
