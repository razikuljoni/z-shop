'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { removeFromWishlist, toggleWishlist } from '@/lib/wishlist';
import { addItem } from '@/lib/cart';
import { prisma } from '@/lib/prisma';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

/** Path (with query) the user came from, for returning after sign-in/toggle. */
async function returnPath(fallback = '/'): Promise<string> {
  const referer = (await headers()).get('referer');
  if (!referer) return fallback;
  try {
    const url = new URL(referer);
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

export async function toggleWishlistAction(formData: FormData) {
  const user = await getCurrentUser();
  const back = await returnPath('/');
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(back)}`);

  const productId = text(formData, 'productId', 64);
  if (!productId) redirect(back);

  await toggleWishlist(user.id, productId);
  revalidatePath('/', 'layout');
  redirect(back);
}

export async function removeWishlistAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect('/sign-in?redirect_url=/account/wishlist');

  const productId = text(formData, 'productId', 64);
  if (productId) await removeFromWishlist(user.id, productId);

  revalidatePath('/account/wishlist');
  revalidatePath('/', 'layout');
  redirect('/account/wishlist');
}


/** Move one wishlisted product into the cart using its cheapest in-stock variant. */
export async function moveWishlistItemToCartAction(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent('/account/wishlist')}`);

  const productId = text(formData, 'productId', 64);
  if (!productId) redirect('/account/wishlist?error=unavailable');

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      status: true,
      variants: { orderBy: [{ stock: 'desc' }, { priceDelta: 'asc' }], select: { id: true, stock: true } },
    },
  });
  const variant = product?.variants.find((item) => item.stock > 0);
  if (!product || product.status !== 'ACTIVE' || !variant) {
    redirect(`/account/wishlist?error=${product && product.status === 'ACTIVE' ? 'out-of-stock' : 'unavailable'}`);
  }

  const added = await addItem(user.id, variant.id, 1);
  if (!added.ok) {
    redirect(`/account/wishlist?error=${added.reason === 'out-of-stock' ? 'out-of-stock' : 'unavailable'}`);
  }
  await removeFromWishlist(user.id, productId);
  revalidatePath('/cart');
  revalidatePath('/account/wishlist');
  revalidatePath('/', 'layout');
  redirect('/account/wishlist?moved=1');
}
