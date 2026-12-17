'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  addItemFor,
  clearCartFor,
  loadCartFor,
  removeItemFor,
  setQuantityFor,
  setSavedForLater,
} from '@/lib/cart';
import { CART_COUPON_COOKIE, currentCartOwner, ensureGuestToken } from '@/lib/cart-session';
import { couponEligibility } from '@/lib/checkout-pricing';
import { prisma } from '@/lib/prisma';

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function wholeNumber(formData: FormData, key: string): number {
  const value = Number(text(formData, key));
  return Number.isFinite(value) ? Math.trunc(value) : 0;
}

/** Every mutation refreshes the cart page and the header/badges. */
function refresh() {
  revalidatePath('/cart');
  revalidatePath('/', 'layout');
}

async function ownerForAction() {
  const owner = await currentCartOwner();
  if (owner) return owner;
  return { guestToken: await ensureGuestToken() };
}

export async function addToCart(formData: FormData) {
  const owner = await ownerForAction();
  const result = await addItemFor(owner, text(formData, 'variantId'), wholeNumber(formData, 'quantity'));
  refresh();

  if (!result.ok) redirect(`/cart?error=${result.reason}`);
  redirect('/cart');
}

export async function updateLine(formData: FormData) {
  const owner = await ownerForAction();
  const itemId = text(formData, 'itemId');
  const requested = wholeNumber(formData, 'quantity');
  const result = await setQuantityFor(owner, itemId, requested);
  refresh();
  if (!result.ok) redirect('/cart?error=not-found');
  redirect('/cart');
}

export async function removeLine(formData: FormData) {
  const owner = await ownerForAction();
  await removeItemFor(owner, text(formData, 'itemId'));
  refresh();
  redirect('/cart');
}

export async function emptyCart() {
  const owner = await ownerForAction();
  await clearCartFor(owner);
  refresh();
  redirect('/cart');
}

export async function saveLine(formData: FormData) {
  const owner = await ownerForAction();
  const result = await setSavedForLater(owner, text(formData, 'itemId'), true);
  refresh();
  redirect(result.ok ? '/cart?saved=1' : '/cart?error=not-found');
}

export async function moveLineToCart(formData: FormData) {
  const owner = await ownerForAction();
  const result = await setSavedForLater(owner, text(formData, 'itemId'), false);
  refresh();
  if (!result.ok) redirect(`/cart?error=${result.reason}`);
  redirect('/cart');
}

export async function removeSavedLine(formData: FormData) {
  const owner = await ownerForAction();
  await removeItemFor(owner, text(formData, 'itemId'));
  refresh();
  redirect('/cart');
}

export async function applyCoupon(formData: FormData) {
  const code = text(formData, 'couponCode').toUpperCase().slice(0, 40);
  const store = await cookies();
  if (!code) {
    store.delete(CART_COUPON_COOKIE);
    redirect('/cart?couponError=empty');
  }

  const owner = await currentCartOwner();
  const cart = owner ? await loadCartFor(owner) : null;
  const coupon = await prisma.coupon.findUnique({
    where: { code },
    select: {
      code: true,
      isActive: true,
      expiresAt: true,
      minSubtotal: true,
      maxUses: true,
      usedCount: true,
      discountType: true,
      value: true,
    },
  });
  const subtotal = cart?.subtotal ?? 0;
  const now = new Date();
  let reason: string | null = null;
  if (!coupon) reason = 'invalid';
  else if (!coupon.isActive) reason = 'inactive';
  else if (coupon.expiresAt && coupon.expiresAt.getTime() <= now.getTime()) reason = 'expired';
  else if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) reason = 'exhausted';
  else if (subtotal < coupon.minSubtotal) reason = 'min-subtotal';
  else if (!couponEligibility(coupon, subtotal, now)) reason = 'invalid';

  if (!cart || !coupon || reason) {
    redirect(`/cart?couponError=${reason ?? 'invalid'}`);
  }

  store.set(CART_COUPON_COOKIE, coupon.code, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect('/cart?coupon=applied');
}

export async function removeCoupon() {
  const store = await cookies();
  store.delete(CART_COUPON_COOKIE);
  redirect('/cart');
}

export interface InlineCartLine {
  productSlug: string;
  title: string;
  variantName: string;
  quantity: number;
  image: string | null;
  total: number;
}

export interface InlineCartSummary {
  lines: InlineCartLine[];
  itemCount: number;
  subtotal: number;
}

export type InlineAddResult =
  | { ok: true; cart: InlineCartSummary }
  | { ok: false; reason: string; requiresAuth?: boolean };

/** Card-level add to cart: works for guests too and returns the cart for the drawer. */
export async function addToCartInline(input: {
  variantId: string;
  quantity?: number;
}): Promise<InlineAddResult> {
  const variantId = typeof input?.variantId === 'string' ? input.variantId : '';
  if (!variantId) return { ok: false, reason: 'invalid-input' };

  const rawQuantity = Math.trunc(Number(input?.quantity ?? 1));
  const quantity = Number.isFinite(rawQuantity) && rawQuantity > 0 ? rawQuantity : 1;

  const owner = await ownerForAction();
  const result = await addItemFor(owner, variantId, quantity);
  if (!result.ok) return { ok: false, reason: result.reason };

  refresh();
  const cart = await loadCartFor(owner);
  return {
    ok: true,
    cart: {
      lines: cart.lines.map((line) => ({
        productSlug: line.productSlug,
        title: line.title,
        variantName: line.variantName,
        quantity: line.quantity,
        image: line.image,
        total: line.total,
      })),
      itemCount: cart.itemCount,
      subtotal: cart.subtotal,
    },
  };
}

