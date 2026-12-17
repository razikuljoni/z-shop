'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { addItem, clearCart, loadCart, removeItem, setQuantity } from '@/lib/cart';

const SIGN_IN = '/sign-in?redirect_url=/cart';

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function wholeNumber(formData: FormData, key: string): number {
  const value = Number(text(formData, key));
  return Number.isFinite(value) ? Math.trunc(value) : 0;
}

/** Cart is server-rendered and per-user, so every mutation refreshes the cart page and the header count. */
function refresh() {
  revalidatePath('/cart');
  revalidatePath('/', 'layout');
}

export async function addToCart(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(SIGN_IN);

  const result = await addItem(user.id, text(formData, 'variantId'), wholeNumber(formData, 'quantity'));
  refresh();

  if (!result.ok) redirect(`/cart?error=${result.reason}`);
  redirect('/cart');
}

export async function updateLine(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(SIGN_IN);

  await setQuantity(user.id, text(formData, 'itemId'), wholeNumber(formData, 'quantity'));
  refresh();
  redirect('/cart');
}

export async function removeLine(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(SIGN_IN);

  await removeItem(user.id, text(formData, 'itemId'));
  refresh();
  redirect('/cart');
}

export async function emptyCart() {
  const user = await getCurrentUser();
  if (!user) redirect(SIGN_IN);

  await clearCart(user.id);
  refresh();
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

/** Card-level add to cart: returns a result instead of navigating so the card can toast in place. */
export async function addToCartInline(input: {
  variantId: string;
  quantity?: number;
}): Promise<InlineAddResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: 'sign-in-required', requiresAuth: true };

  const variantId = typeof input?.variantId === 'string' ? input.variantId : '';
  if (!variantId) return { ok: false, reason: 'invalid-input' };

  const rawQuantity = Math.trunc(Number(input?.quantity ?? 1));
  const quantity = Number.isFinite(rawQuantity) && rawQuantity > 0 ? rawQuantity : 1;

  const result = await addItem(user.id, variantId, quantity);
  if (!result.ok) return { ok: false, reason: result.reason };

  refresh();
  const cart = await loadCart(user.id);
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
