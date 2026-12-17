'use client';

import { useTransition } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2, ShoppingCart } from 'lucide-react';
import { toast } from 'sonner';
import { addToCartInline } from '@/app/cart/actions';

export function CardAddToCart({
  variantId,
  productTitle,
  inStock,
}: {
  variantId: string | null;
  productTitle: string;
  inStock: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  if (!inStock || !variantId) {
    return (
      <button
        type="button"
        disabled
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface-muted px-3 text-sm font-semibold text-muted"
      >
        Out of stock
      </button>
    );
  }

  function add() {
    startTransition(async () => {
      const result = await addToCartInline({ variantId: variantId!, quantity: 1 });
      if (!result.ok) {
        if (result.requiresAuth) {
          router.push(`/sign-in?redirect_url=${encodeURIComponent(pathname || '/')}`);
          return;
        }
        toast.error(
          result.reason === 'out-of-stock'
            ? 'That item just went out of stock.'
            : result.reason === 'unavailable'
              ? 'This product is no longer available.'
              : 'Could not add to cart. Please try again.'
        );
        return;
      }
      toast.success(`${productTitle} added to cart`, {
        action: { label: 'View cart', onClick: () => router.push('/cart') },
      });
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={add}
      disabled={pending}
      aria-busy={pending}
      aria-label={`Add ${productTitle} to cart`}
      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <ShoppingCart size={17} aria-hidden="true" />}
      {pending ? 'Adding…' : 'Add to cart'}
    </button>
  );
}
