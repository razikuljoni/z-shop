import { prisma } from './prisma';
import { cartSubtotal, clampQuantity, combinedQuantity, unitPrice } from './cart-pricing';
import { lineTotal } from './money';

export type CartIssue = 'unavailable' | 'over-stock';

export interface CartLine {
  id: string;
  variantId: string;
  productSlug: string;
  title: string;
  variantName: string;
  sku: string;
  image: string | null;
  quantity: number;
  unitPrice: number;
  total: number;
  stock: number;
  issue: CartIssue | null;
}

export interface CartView {
  lines: CartLine[];
  saved: CartLine[];
  subtotal: number;
  itemCount: number;
  hasIssues: boolean;
}

export type CartOwner = { userId: string } | { guestToken: string };

function ownerWhere(owner: CartOwner) {
  return 'userId' in owner ? { userId: owner.userId } : { guestToken: owner.guestToken };
}

const EMPTY_CART: CartView = { lines: [], saved: [], subtotal: 0, itemCount: 0, hasIssues: false };

/**
 * Read a cart. Prices are recomputed from the product base price plus the
 * variant delta on every call, so a stored price can never go stale.
 */
export async function loadCartFor(owner: CartOwner): Promise<CartView> {
  const cart = await prisma.cart.findUnique({
    where: ownerWhere(owner),
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: {
          product: {
            select: { slug: true, title: true, status: true, basePrice: true, images: true },
          },
          variant: { select: { name: true, sku: true, priceDelta: true, stock: true } },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) return EMPTY_CART;

  const toLine = (item: (typeof cart.items)[number]): CartLine => {
    const price = unitPrice(item.product.basePrice, item.variant.priceDelta);
    const issue: CartIssue | null =
      item.product.status !== 'ACTIVE'
        ? 'unavailable'
        : item.quantity > item.variant.stock
          ? 'over-stock'
          : null;

    return {
      id: item.id,
      variantId: item.variantId,
      productSlug: item.product.slug,
      title: item.product.title,
      variantName: item.variant.name,
      sku: item.variant.sku,
      image: item.product.images[0] ?? null,
      quantity: item.quantity,
      unitPrice: price,
      total: lineTotal(price, item.quantity),
      stock: item.variant.stock,
      issue,
    };
  };

  const lines = cart.items.filter((item) => !item.savedForLater).map(toLine);
  const saved = cart.items.filter((item) => item.savedForLater).map(toLine);

  return {
    lines,
    saved,
    subtotal: cartSubtotal(lines),
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    hasIssues: lines.some((line) => line.issue !== null),
  };
}

export async function loadCart(userId: string): Promise<CartView> {
  return loadCartFor({ userId });
}

export async function loadGuestCart(guestToken: string): Promise<CartView> {
  return loadCartFor({ guestToken });
}

export async function countCartItemsFor(owner: CartOwner): Promise<number> {
  const result = await prisma.cartItem.aggregate({
    where: { cart: ownerWhere(owner), savedForLater: false },
    _sum: { quantity: true },
  });
  return result._sum.quantity ?? 0;
}

export async function countCartItems(userId: string): Promise<number> {
  return countCartItemsFor({ userId });
}

export async function countGuestCartItems(guestToken: string): Promise<number> {
  return countCartItemsFor({ guestToken });
}

export type AddItemResult =
  | { ok: true; quantity: number }
  | { ok: false; reason: 'unavailable' | 'out-of-stock' };

/** Add to cart, clamping to live stock and the per-line cap. Stock is read here, never trusted from the client. */
export async function addItemFor(
  owner: CartOwner,
  variantId: string,
  requestedQuantity: number,
): Promise<AddItemResult> {
  if (!variantId) return { ok: false, reason: 'unavailable' };

  const variant = await prisma.variant.findUnique({
    where: { id: variantId },
    select: { id: true, productId: true, stock: true, product: { select: { status: true } } },
  });
  if (!variant || variant.product.status !== 'ACTIVE') return { ok: false, reason: 'unavailable' };

  const added = clampQuantity(requestedQuantity, variant.stock);
  if (added === 0) return { ok: false, reason: 'out-of-stock' };

  const where = ownerWhere(owner);
  const cart = await prisma.cart.upsert({
    where,
    update: {},
    create: owner,
    select: { id: true },
  });

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    select: { quantity: true, savedForLater: true },
  });

  const quantity = combinedQuantity(existing?.quantity ?? 0, added, variant.stock);

  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    update: { quantity, savedForLater: false },
    create: { cartId: cart.id, productId: variant.productId, variantId, quantity },
  });

  return { ok: true, quantity };
}

export async function addItem(userId: string, variantId: string, requestedQuantity: number): Promise<AddItemResult> {
  return addItemFor({ userId }, variantId, requestedQuantity);
}

export async function addGuestItem(
  guestToken: string,
  variantId: string,
  requestedQuantity: number,
): Promise<AddItemResult> {
  return addItemFor({ guestToken }, variantId, requestedQuantity);
}

export type MutateResult = { ok: true; quantity: number } | { ok: false; reason: 'not-found' };

/** Set a line quantity; 0 (or a sold-out variant) removes the line. Ownership is enforced in the where clause. */
export async function setQuantityFor(
  owner: CartOwner,
  itemId: string,
  requestedQuantity: number,
): Promise<MutateResult> {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: ownerWhere(owner) },
    select: { id: true, variant: { select: { stock: true } } },
  });
  if (!item) return { ok: false, reason: 'not-found' };

  const quantity = clampQuantity(requestedQuantity, item.variant.stock);
  if (quantity === 0) {
    await prisma.cartItem.delete({ where: { id: item.id } });
    return { ok: true, quantity: 0 };
  }

  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return { ok: true, quantity };
}

export async function setQuantity(userId: string, itemId: string, requestedQuantity: number): Promise<MutateResult> {
  return setQuantityFor({ userId }, itemId, requestedQuantity);
}

export async function removeItemFor(owner: CartOwner, itemId: string): Promise<boolean> {
  const deleted = await prisma.cartItem.deleteMany({ where: { id: itemId, cart: ownerWhere(owner) } });
  return deleted.count > 0;
}

export async function removeItem(userId: string, itemId: string): Promise<boolean> {
  return removeItemFor({ userId }, itemId);
}

export async function clearCartFor(owner: CartOwner): Promise<number> {
  const deleted = await prisma.cartItem.deleteMany({ where: { cart: ownerWhere(owner) } });
  return deleted.count;
}

export async function clearCart(userId: string): Promise<number> {
  return clearCartFor({ userId });
}

export type SavedResult =
  | { ok: true }
  | { ok: false; reason: 'not-found' | 'unavailable' | 'out-of-stock' };

/** Move a cart line between the active cart and the saved-for-later list. */
export async function setSavedForLater(
  owner: CartOwner,
  itemId: string,
  saved: boolean,
): Promise<SavedResult> {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: ownerWhere(owner) },
    select: {
      id: true,
      variant: {
        select: { stock: true, product: { select: { status: true } } },
      },
    },
  });
  if (!item) return { ok: false, reason: 'not-found' };

  if (!saved) {
    if (item.variant.product.status !== 'ACTIVE') return { ok: false, reason: 'unavailable' };
    if (item.variant.stock <= 0) return { ok: false, reason: 'out-of-stock' };
  }

  await prisma.cartItem.update({ where: { id: item.id }, data: { savedForLater: saved } });
  return { ok: true };
}

/**
 * Merge a guest cart into the signed-in user's cart exactly once.
 * Quantities sum and clamp to live stock; the guest cart is deleted in the
 * same transaction so replaying an old cookie is a no-op.
 */
export async function mergeGuestCartIntoUser(userId: string, guestToken: string): Promise<void> {
  if (!guestToken) return;

  await prisma.$transaction(async (tx) => {
    const guest = await tx.cart.findUnique({
      where: { guestToken },
      include: { items: true },
    });
    if (!guest) return;

    if (guest.items.length > 0) {
      const userCart = await tx.cart.upsert({
        where: { userId },
        update: {},
        create: { userId },
        select: { id: true },
      });

      for (const item of guest.items) {
        const variant = await tx.variant.findUnique({
          where: { id: item.variantId },
          select: { stock: true, product: { select: { status: true } } },
        });
        if (!variant || variant.product.status !== 'ACTIVE' || variant.stock <= 0) continue;

        const existing = await tx.cartItem.findUnique({
          where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } },
          select: { quantity: true, savedForLater: true },
        });
        const quantity = combinedQuantity(existing?.quantity ?? 0, item.quantity, variant.stock);
        if (quantity <= 0) continue;

        await tx.cartItem.upsert({
          where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } },
          update: {
            quantity,
            savedForLater: Boolean(existing?.savedForLater || item.savedForLater),
          },
          create: {
            cartId: userCart.id,
            productId: item.productId,
            variantId: item.variantId,
            quantity,
            savedForLater: item.savedForLater,
          },
        });
      }
    }

    await tx.cart.delete({ where: { id: guest.id } });
  });
}
