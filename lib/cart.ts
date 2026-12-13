import { prisma } from './prisma';
import { cartSubtotal, clampQuantity, unitPrice } from './cart-pricing';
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
  subtotal: number;
  itemCount: number;
  hasIssues: boolean;
}

const EMPTY_CART: CartView = { lines: [], subtotal: 0, itemCount: 0, hasIssues: false };

/**
 * Read a user's cart. Prices are recomputed from the product base price plus the
 * variant delta on every call, so a stored price can never go stale.
 */
export async function loadCart(userId: string): Promise<CartView> {
  const cart = await prisma.cart.findUnique({
    where: { userId },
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

  const lines = cart.items.map((item): CartLine => {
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
  });

  return {
    lines,
    subtotal: cartSubtotal(lines),
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    hasIssues: lines.some((line) => line.issue !== null),
  };
}

export async function countCartItems(userId: string): Promise<number> {
  const result = await prisma.cartItem.aggregate({
    where: { cart: { userId } },
    _sum: { quantity: true },
  });
  return result._sum.quantity ?? 0;
}

export type AddItemResult =
  | { ok: true; quantity: number }
  | { ok: false; reason: 'unavailable' | 'out-of-stock' };

/** Add to cart, clamping to live stock and the per-line cap. Stock is read here, never trusted from the client. */
export async function addItem(
  userId: string,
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

  const cart = await prisma.cart.upsert({
    where: { userId },
    update: {},
    create: { userId },
    select: { id: true },
  });

  const existing = await prisma.cartItem.findUnique({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    select: { quantity: true },
  });

  const quantity = clampQuantity((existing?.quantity ?? 0) + added, variant.stock);

  await prisma.cartItem.upsert({
    where: { cartId_variantId: { cartId: cart.id, variantId } },
    update: { quantity },
    create: { cartId: cart.id, productId: variant.productId, variantId, quantity },
  });

  return { ok: true, quantity };
}

export type MutateResult = { ok: true; quantity: number } | { ok: false; reason: 'not-found' };

/** Set a line quantity; 0 (or a sold-out variant) removes the line. Ownership is enforced in the where clause. */
export async function setQuantity(
  userId: string,
  itemId: string,
  requestedQuantity: number,
): Promise<MutateResult> {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: { userId } },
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

export async function removeItem(userId: string, itemId: string): Promise<boolean> {
  const deleted = await prisma.cartItem.deleteMany({ where: { id: itemId, cart: { userId } } });
  return deleted.count > 0;
}

export async function clearCart(userId: string): Promise<number> {
  const deleted = await prisma.cartItem.deleteMany({ where: { cart: { userId } } });
  return deleted.count;
}
