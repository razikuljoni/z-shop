'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';

/**
 * Mobile-only sticky filter/sort launcher. The filter panel is rendered on the
 * server and passed through so desktop and mobile use identical filter logic.
 */
export function MobileFilterBar({ total, children }: { total: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div>
      <div className="sticky top-[152px] z-30 -mx-4 mb-4 border-y border-line bg-page/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          className="flex h-11 w-full items-center justify-between rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal size={17} aria-hidden="true" /> Filter &amp; sort
          </span>
          <span className="text-xs font-medium text-muted tabular-nums">{total} products</span>
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-end lg:hidden" role="dialog" aria-modal="true" aria-label="Filter and sort products">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Close filters"
            onClick={() => setOpen(false)}
          />
          <div className="relative flex max-h-[85vh] w-full flex-col rounded-t-2xl bg-card text-ink shadow-lift">
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <h2 className="text-base font-bold">Filter &amp; sort</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-surface-muted"
                aria-label="Close filters"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4" onClick={(event) => {
              const target = event.target as HTMLElement;
              if (target.closest('a')) setOpen(false);
            }}>
              {children}
            </div>
            <div className="border-t border-line p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Show {total} {total === 1 ? 'product' : 'products'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
