'use client';

import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

/** Account-area recovery boundary: a failed first load offers retry instead of a dead error page. */
export default function AccountError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-8 text-center">
      <h2 className="text-lg font-bold text-ink">We could not load your account</h2>
      <p className="mt-2 text-sm text-muted">
        Your session is fine — this view failed to render. Retry, or head back to the storefront.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className={buttonVariants({ variant: 'primary' })}>
          <RotateCcw size={16} aria-hidden="true" /> Try again
        </button>
        <Link href="/" className={buttonVariants({ variant: 'secondary' })}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
