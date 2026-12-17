'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Minus, Plus, Share2, ShoppingCart, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { formatPrice } from '@/lib/money';
import { MAX_QUANTITY_PER_LINE } from '@/lib/cart-pricing';
import { addToCartInline } from '@/app/cart/actions';
import { CART_DRAWER_EVENT } from './MiniCartDrawer';
import { WishlistToggle } from './WishlistToggle';

interface VariantOption {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
}

export function VariantPicker({
  variants,
  compareAtPrice,
  signedIn,
  productSlug,
  productId,
  wishlisted,
  initialVariantId,
  deliveryFees,
}: {
  variants: VariantOption[];
  compareAtPrice: number | null;
  signedIn: boolean;
  productSlug: string;
  productId: string;
  wishlisted: boolean;
  initialVariantId?: string;
  deliveryFees: Record<'INSIDE_DHAKA' | 'OUTSIDE_DHAKA', number>;
}) {
  const router = useRouter();
  const ctaRef = useRef<HTMLDivElement>(null);
  const initial =
    variants.find((variant) => variant.id === initialVariantId) ??
    variants.find((variant) => variant.stock > 0) ??
    variants[0];
  const [selectedId, setSelectedId] = useState(initial?.id);
  const [quantity, setQuantity] = useState(1);
  const [pending, startTransition] = useTransition();
  const [showSticky, setShowSticky] = useState(false);
  const selected = variants.find((variant) => variant.id === selectedId) ?? initial;
  const maxQuantity = selected ? Math.max(1, Math.min(selected.stock, MAX_QUANTITY_PER_LINE)) : 1;
  const discountPercent =
    selected && compareAtPrice && compareAtPrice > selected.price
      ? Math.round(((compareAtPrice - selected.price) / compareAtPrice) * 100)
      : null;

  useEffect(() => {
    const update = () => {
      const rect = ctaRef.current?.getBoundingClientRect();
      setShowSticky(Boolean(rect && rect.bottom < 0));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  if (!selected) {
    return <p className="text-sm text-danger">This product has no purchasable option.</p>;
  }

  function selectVariant(id: string) {
    const next = variants.find((variant) => variant.id === id);
    if (!next || next.stock <= 0) return;
    setSelectedId(id);
    setQuantity(1);
    const url = new URL(window.location.href);
    url.searchParams.set('variant', id);
    window.history.replaceState(null, '', `${url.pathname}${url.search}`);
  }

  function handleAdd() {
    if (!selected || selected.stock <= 0 || pending) return;
    const variantId = selected.id;
    const qty = quantity;
    startTransition(async () => {
      const result = await addToCartInline({ variantId, quantity: qty });
      if (!result.ok) {
        if (result.requiresAuth) {
          const returnTo = `/products/${productSlug}?variant=${encodeURIComponent(variantId)}`;
          router.push(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
          return;
        }
        toast.error(
          result.reason === 'out-of-stock'
            ? 'That option just ran out of stock.'
            : 'This product is no longer available.',
        );
        return;
      }
      toast.success('Added to cart', { description: `${selected.name} × ${qty}` });
      window.dispatchEvent(
        new CustomEvent(CART_DRAWER_EVENT, { detail: result.cart }),
      );
      router.refresh();
    });
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: document.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied');
      }
    } catch {
      // User dismissed the share sheet or clipboard was blocked.
    }
  }

  function checkoutHref(): string {
    const checkoutUrl = `/checkout?buyNow=${encodeURIComponent(selected!.id)}&qty=${quantity}`;
    return signedIn
      ? checkoutUrl
      : `/sign-in?redirect_url=${encodeURIComponent(checkoutUrl)}`;
  }

  const outOfStock = selected.stock <= 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[28px] font-bold leading-none tabular-nums text-ink">
          {formatPrice(selected.price)}
        </span>
        {compareAtPrice && compareAtPrice > selected.price && (
          <span className="text-sm tabular-nums text-muted line-through">
            {formatPrice(compareAtPrice)}
          </span>
        )}
        {discountPercent !== null && discountPercent > 0 && (
          <span className="rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger">
            -{discountPercent}%
          </span>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-line bg-surface-muted p-3 text-[13px] text-body">
        <p className="flex items-center justify-between gap-2">
          <span>Cash on delivery</span>
          <span className="font-semibold text-success">Available nationwide</span>
        </p>
        <p className="flex items-center justify-between gap-2">
          <span>Delivery charge</span>
          <span className="tabular-nums text-ink">
            Inside Dhaka {formatPrice(deliveryFees.INSIDE_DHAKA)} · Outside{' '}
            {formatPrice(deliveryFees.OUTSIDE_DHAKA)}
          </span>
        </p>
      </div>

      {variants.length > 1 && (
        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold text-ink">
            Choose an option
            {selected && <span className="ml-2 font-normal text-muted">{selected.name}</span>}
          </legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const active = variant.id === selected.id;
              const disabled = variant.stock <= 0;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => selectVariant(variant.id)}
                  aria-pressed={active}
                  disabled={disabled}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-left text-[13px] transition-colors ${
                    active
                      ? 'border-primary bg-primary-soft text-ink'
                      : 'border-line bg-card text-body hover:border-line-strong'
                  } ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
                >
                  <span className="flex items-center gap-1.5 font-semibold">
                    {active && <Check size={14} className="text-primary" aria-hidden="true" />}
                    {variant.name}
                  </span>
                  <span className="block text-[11px] tabular-nums text-muted">
                    {formatPrice(variant.price)} · {disabled ? 'Out of stock' : `${variant.stock} in stock`}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <p
        className={`text-sm font-semibold ${outOfStock ? 'text-danger' : 'text-success'}`}
        aria-live="polite"
      >
        {outOfStock ? 'Currently out of stock' : `In stock — ${selected.stock} available`}
      </p>

      <div className="flex items-center gap-3">
        <span className="text-[13px] font-semibold text-ink">Quantity</span>
        <div className="inline-flex h-11 items-center overflow-hidden rounded-lg border border-line-strong bg-card">
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            disabled={quantity <= 1 || outOfStock}
            aria-label="Decrease quantity"
            className="flex h-11 w-11 items-center justify-center text-ink hover:bg-surface-muted disabled:opacity-40"
          >
            <Minus size={16} aria-hidden="true" />
          </button>
          <output
            aria-label="Quantity"
            className="w-12 text-center text-sm font-semibold tabular-nums text-ink"
          >
            {quantity}
          </output>
          <button
            type="button"
            onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
            disabled={quantity >= maxQuantity || outOfStock}
            aria-label="Increase quantity"
            className="flex h-11 w-11 items-center justify-center text-ink hover:bg-surface-muted disabled:opacity-40"
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        </div>
        {selected.stock > 0 && selected.stock <= 5 && (
          <span className="text-xs text-warning">Only {selected.stock} left</span>
        )}
      </div>

      <div ref={ctaRef} className="space-y-2">
        <button
          type="button"
          onClick={handleAdd}
          disabled={outOfStock || pending}
          aria-busy={pending}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[15px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 sm:h-13"
        >
          {pending ? (
            <Loader2 size={19} className="animate-spin" aria-hidden="true" />
          ) : (
            <ShoppingCart size={19} aria-hidden="true" />
          )}
          {outOfStock ? 'Out of stock' : pending ? 'Adding…' : 'Add to cart'}
        </button>
        {outOfStock ? (
          <button
            type="button"
            disabled
            className="flex h-12 w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-berry/50 px-5 text-[15px] font-semibold text-white sm:h-13"
          >
            <Zap size={19} aria-hidden="true" /> Buy now
          </button>
        ) : (
          <Link
            href={checkoutHref()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-berry px-5 text-[15px] font-semibold text-white transition-colors hover:bg-berry-hover sm:h-13"
          >
            <Zap size={19} aria-hidden="true" /> Buy now
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <WishlistToggle productId={productId} wishlisted={wishlisted} variant="labeled" />
        <button
          type="button"
          onClick={share}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          <Share2 size={17} aria-hidden="true" /> Share
        </button>
      </div>

      <ul className="space-y-2 border-t border-line pt-4 text-[13px] text-body">
        <li>Returns can be requested after delivery from your account orders.</li>
        <li>Reviews come only from delivered orders.</li>
        <li>Need help? Visit the Help page for delivery, returns, and contact options.</li>
      </ul>

      {showSticky && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card p-3 shadow-lift lg:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0">
              <p className="text-lg font-bold leading-tight tabular-nums text-ink">
                {formatPrice(selected.price)}
              </p>
              <p className="truncate text-[11px] text-muted">{selected.name}</p>
            </div>
            <button
              type="button"
              onClick={handleAdd}
              disabled={outOfStock || pending}
              aria-busy={pending}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              {pending ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <ShoppingCart size={16} aria-hidden="true" />
              )}
              Add to cart
            </button>
            {outOfStock ? (
              <button
                type="button"
                disabled
                className="flex h-11 flex-1 items-center justify-center rounded-xl bg-berry/50 px-3 text-sm font-semibold text-white"
              >
                Buy now
              </button>
            ) : (
              <Link
                href={checkoutHref()}
                className="flex h-11 flex-1 items-center justify-center rounded-xl bg-berry px-3 text-sm font-semibold text-white"
              >
                Buy now
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
