'use client';

import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';

/**
 * Submit control for the checkout form. `useFormStatus` locks the button while
 * the server action runs, so a double click cannot fire a second request; the
 * hidden idempotency key covers retries and slow networks.
 */
export function PlaceOrderButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-busy={pending}
      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-muted"
    >
      {pending && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
      {pending ? 'Placing order…' : 'Place order'}
    </button>
  );
}
