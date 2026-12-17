import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { getCurrentUser } from './auth';
import { countCartItemsFor, loadCartFor, type CartOwner, type CartView } from './cart';

export const GUEST_CART_COOKIE = 'zshop_guest';
export const CART_COUPON_COOKIE = 'zshop_coupon';
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export async function readGuestToken(): Promise<string | null> {
  const value = (await cookies()).get(GUEST_CART_COOKIE)?.value;
  return value && TOKEN_PATTERN.test(value) ? value : null;
}

/** Server actions only: create the anonymous cart cookie on first add. */
export async function ensureGuestToken(): Promise<string> {
  const existing = await readGuestToken();
  if (existing) return existing;

  const token = randomUUID();
  const store = await cookies();
  store.set(GUEST_CART_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 60,
  });
  return token;
}

export async function currentCartOwner(): Promise<CartOwner | null> {
  const user = await getCurrentUser();
  if (user) return { userId: user.id };
  const guestToken = await readGuestToken();
  return guestToken ? { guestToken } : null;
}

export async function loadCurrentCart(): Promise<CartView> {
  const owner = await currentCartOwner();
  if (!owner) return { lines: [], saved: [], subtotal: 0, itemCount: 0, hasIssues: false };
  return loadCartFor(owner);
}

export async function countCurrentCartItems(): Promise<number> {
  const owner = await currentCartOwner();
  if (!owner) return 0;
  return countCartItemsFor(owner);
}
