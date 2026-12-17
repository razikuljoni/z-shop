'use client';

import Link from 'next/link';
import { Home, RotateCcw, Search } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="container-help flex flex-col items-center py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-danger">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-bold text-ink sm:text-[32px]">This page could not be loaded</h1>
      <p className="mt-2 max-w-md text-[15px] text-muted">
        A temporary error interrupted the page. Try again, or go back to browsing.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">Reference: {error.digest}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className={buttonVariants({ variant: 'primary', size: 'lg' })}>
          <RotateCcw size={18} aria-hidden="true" /> Try again
        </button>
        <Link href="/" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
          <Home size={18} aria-hidden="true" /> Home
        </Link>
        <Link href="/search" className={buttonVariants({ variant: 'ghost', size: 'lg' })}>
          <Search size={18} aria-hidden="true" /> Search
        </Link>
      </div>
    </div>
  );
}
