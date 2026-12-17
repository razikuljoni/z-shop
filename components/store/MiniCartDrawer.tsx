'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X } from 'lucide-react';
import { formatBdt } from '@/lib/money';
import type { InlineCartSummary } from '@/app/cart/actions';

export const CART_DRAWER_EVENT = 'zshop:open-cart-drawer';

export function MiniCartDrawer() {
  const [cart, setCart] = useState<InlineCartSummary | null>(null);

  useEffect(() => {
    const open = (event: Event) => {
      const detail = (event as CustomEvent<InlineCartSummary | undefined>).detail;
      if (detail) setCart(detail);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCart(null);
    };
    window.addEventListener(CART_DRAWER_EVENT, open);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener(CART_DRAWER_EVENT, open);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  if (!cart) return null;

  return (
    <div className="fixed inset-0 z-[70]" role="presentation">
      <button
        type="button"
        aria-label="Close cart preview"
        className="absolute inset-0 bg-black/45"
        onClick={() => setCart(null)}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Added to cart"
        className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col bg-card shadow-lift"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <p className="text-xs font-semibold text-success">Added to cart</p>
            <h2 className="text-lg font-bold text-ink">
              Your cart · {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCart(null)}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-ink"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
          {cart.lines.map((line) => (
            <li key={`${line.productSlug}-${line.variantName}`} className="flex gap-3 py-3">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                {line.image && (
                  <Image src={line.image} alt={line.title} fill sizes="64px" className="object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-semibold text-ink">{line.title}</p>
                <p className="text-xs text-muted">
                  {line.variantName} · Qty {line.quantity}
                </p>
              </div>
              <span className="text-sm font-bold tabular-nums text-ink">{formatBdt(line.total)}</span>
            </li>
          ))}
        </ul>

        <div className="space-y-3 border-t border-line p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted">Subtotal</span>
            <span className="text-lg font-bold tabular-nums text-ink">{formatBdt(cart.subtotal)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Link
              href="/cart"
              onClick={() => setCart(null)}
              className="flex h-11 items-center justify-center rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
            >
              View cart
            </Link>
            <Link
              href="/checkout"
              onClick={() => setCart(null)}
              className="flex h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Checkout
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
