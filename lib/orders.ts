import { randomUUID } from 'node:crypto';
import { prisma } from './prisma';
import { MAX_QUANTITY_PER_LINE, unitPrice } from './cart-pricing';
import { couponDiscount, couponEligibility, orderTotals } from './checkout-pricing';
import { lineTotal } from './money';
import { feesFromSettings } from './store-settings';
import type { DeliveryZone, PaymentMethod, Prisma, PrismaClient } from '../prisma/generated/client';

export type PlaceOrderFailure =
  | 'empty-cart'
  | 'cart-has-issues'
  | 'no-address'
  | 'invalid-coupon';

export type PlaceOrderResult =
  | { ok: true; orderId: string; orderNumber: string; total: number; tranId: string | null; paymentMethod: PaymentMethod }
  | { ok: false; reason: PlaceOrderFailure };

/** Throwing (not returning) is what rolls back an interactive transaction. */
class PlaceOrderAbort extends Error {
  constructor(readonly reason: PlaceOrderFailure) {
    super(`placeOrder aborted: ${reason}`);
  }
}

export interface InlineShipping {
  recipient: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  area?: string | null;
  zone: DeliveryZone;
}

/**
 * Place an order (COD by default, or SSLCommerz pending payment) from the user's cart, in one transaction:
 * re-validate stock/availability, snapshot lines, decrement stock, increment
 * any coupon, and clear the cart. Nothing is priced by the client.
 *
 * Shipping comes from a saved address (`addressId`, must belong to the user)
 * or inline fields. Either way it is snapshotted onto the order.
 */
export async function placeOrder(
  userId: string | null,
  input: {
    guestToken?: string | null;
    addressId?: string | null;
    shipping?: InlineShipping | null;
    contactEmail?: string | null;
    couponCode?: string | null;
    note?: string | null;
    paymentMethod?: PaymentMethod;
    idempotencyKey?: string | null;
    buyNow?: { variantId: string; quantity: number } | null;
  },
  db: Pick<PrismaClient, '$transaction'> = prisma,
): Promise<PlaceOrderResult> {
  const couponCode = input.couponCode?.trim().toUpperCase() || null;
  const idempotencyKey = input.idempotencyKey?.trim().slice(0, 64) || null;
  const guestToken = userId ? null : input.guestToken?.trim() || null;

  const run = async (tx: Prisma.TransactionClient): Promise<PlaceOrderResult> => {
    // Serialize concurrent submits on the same cart. Without the row lock two
    // requests can both consume it (and its stock) into two separate orders.
    if (userId) {
      await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE`;
    } else if (guestToken) {
      await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "guestToken" = ${guestToken} FOR UPDATE`;
    }

    // A retried submit (same form key) returns the order it already created
    // instead of failing on an empty cart or charging stock twice.
    if (idempotencyKey) {
      const existing = await tx.order.findFirst({
        where: { idempotencyKey, userId },
        select: { id: true, orderNumber: true, total: true, tranId: true, paymentMethod: true },
      });
      if (existing) {
        return {
          ok: true,
          orderId: existing.id,
          orderNumber: existing.orderNumber,
          total: existing.total,
          tranId: existing.tranId,
          paymentMethod: existing.paymentMethod,
        };
      }
    }

    const lines: { productId: string; variantId: string; title: string; variantName: string; sku: string; unit: number; quantity: number; total: number }[] = [];
    let subtotal = 0;
    let cartIdToClear: string | null = null;

    if (input.buyNow) {
      // Buy Now checks out a single variant without touching the saved cart.
      const quantity = Math.trunc(input.buyNow.quantity);
      if (!input.buyNow.variantId || !Number.isFinite(quantity) || quantity < 1 || quantity > MAX_QUANTITY_PER_LINE) {
        throw new PlaceOrderAbort('cart-has-issues');
      }
      const variant = await tx.variant.findUnique({
        where: { id: input.buyNow.variantId },
        include: { product: { select: { id: true, status: true, basePrice: true, title: true } } },
      });
      if (!variant || variant.product.status !== 'ACTIVE' || quantity > variant.stock) {
        throw new PlaceOrderAbort('cart-has-issues');
      }
      const unit = unitPrice(variant.product.basePrice, variant.priceDelta);
      const total = lineTotal(unit, quantity);
      subtotal = total;
      lines.push({
        productId: variant.product.id,
        variantId: variant.id,
        title: variant.product.title,
        variantName: variant.name,
        sku: variant.sku,
        unit,
        quantity,
        total,
      });
    } else {
      if (!userId && !guestToken) throw new PlaceOrderAbort('empty-cart');
      const cart = await tx.cart.findUnique({
        where: (userId ? { userId } : { guestToken: guestToken as string }) as Prisma.CartWhereUniqueInput,
        include: {
          items: {
            where: { savedForLater: false },
            include: {
              product: { select: { status: true, basePrice: true, title: true } },
              variant: { select: { name: true, sku: true, priceDelta: true, stock: true } },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) throw new PlaceOrderAbort('empty-cart');
      cartIdToClear = cart.id;

      // Re-validate every line against live catalog state inside the transaction.
      for (const item of cart.items) {
        if (item.product.status !== 'ACTIVE') throw new PlaceOrderAbort('cart-has-issues');
        if (item.quantity > item.variant.stock) throw new PlaceOrderAbort('cart-has-issues');
        const unit = unitPrice(item.product.basePrice, item.variant.priceDelta);
        const total = lineTotal(unit, item.quantity);
        subtotal += total;
        lines.push({
          productId: item.productId,
          variantId: item.variantId,
          title: item.product.title,
          variantName: item.variant.name,
          sku: item.variant.sku,
          unit,
          quantity: item.quantity,
          total,
        });
      }
    }

    // Resolve shipping snapshot.
    let shipping: InlineShipping | null = input.shipping ?? null;
    if (input.addressId && userId) {
      const address = await tx.address.findFirst({ where: { id: input.addressId, userId } });
      if (!address) throw new PlaceOrderAbort('no-address');
      shipping = {
        recipient: address.recipient,
        phone: address.phone,
        line1: address.line1,
        line2: address.line2,
        city: address.city,
        area: address.area,
        zone: address.zone,
      };
    }
    if (!shipping && userId) {
      const fallback = await tx.address.findFirst({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });
      if (!fallback) throw new PlaceOrderAbort('no-address');
      shipping = {
        recipient: fallback.recipient,
        phone: fallback.phone,
        line1: fallback.line1,
        line2: fallback.line2,
        city: fallback.city,
        area: fallback.area,
        zone: fallback.zone,
      };
    }

    if (!shipping) throw new PlaceOrderAbort('no-address');

    // Coupon (server-side eligibility + discount).
    let discount = 0;
    let coupon: { id: string; code: string } | null = null;
    if (couponCode) {
      const found = await tx.coupon.findUnique({ where: { code: couponCode } });
      if (!found || !couponEligibility(found, subtotal)) {
        throw new PlaceOrderAbort('invalid-coupon');
      }
      discount = couponDiscount(found, subtotal);
      coupon = { id: found.id, code: found.code };

      // Claim one use atomically. The eligibility read above can be stale under
      // concurrent checkouts, so the cap is re-checked in the update predicate.
      const claimed = await tx.coupon.updateMany({
        where: {
          id: found.id,
          isActive: true,
          ...(found.maxUses === null ? {} : { usedCount: { lt: found.maxUses } }),
        },
        data: { usedCount: { increment: 1 } },
      });
      if (claimed.count !== 1) throw new PlaceOrderAbort('invalid-coupon');
    }

    const settings = await tx.storeSettings.findUnique({ where: { id: 'default' } });
    const totals = orderTotals(subtotal, discount, shipping.zone, settings ? feesFromSettings(settings) : undefined);

    // Decrement stock atomically per variant; abort if a concurrent buyer took it.
    for (const line of lines) {
      const updated = await tx.variant.updateMany({
        where: { id: line.variantId, stock: { gte: line.quantity } },
        data: { stock: { decrement: line.quantity } },
      });
      if (updated.count !== 1) throw new PlaceOrderAbort('cart-has-issues');
    }

    const orderNumber = `ZS-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${randomUUID().slice(0, 6).toUpperCase()}`;

    const order = await tx.order.create({
      data: {
        orderNumber,
        userId,
        status: 'PENDING_CONFIRMATION',
        paymentMethod: input.paymentMethod ?? 'COD',
        paymentStatus: (input.paymentMethod ?? 'COD') === 'SSLCOMMERZ' ? 'PENDING' : 'UNPAID',
        tranId: (input.paymentMethod ?? 'COD') === 'SSLCOMMERZ' ? orderNumber : null,
        subtotal: totals.subtotal,
        discount: totals.discount,
        deliveryCharge: totals.deliveryCharge,
        total: totals.total,
        couponId: coupon?.id ?? null,
        couponCode: coupon?.code ?? null,
        idempotencyKey,
        contactEmail: input.contactEmail?.trim().slice(0, 160) || null,
        shippingName: shipping.recipient,
        shippingPhone: shipping.phone,
        shippingAddress: [shipping.line1, shipping.line2, shipping.area].filter(Boolean).join(', '),
        shippingCity: shipping.city,
        shippingZone: shipping.zone,
        note: input.note?.trim().slice(0, 500) || null,
        items: {
          create: lines.map((line) => ({
            productId: line.productId,
            variantId: line.variantId,
            title: line.title,
            variantName: line.variantName,
            sku: line.sku,
            unitPrice: line.unit,
            quantity: line.quantity,
            lineTotal: line.total,
          })),
        },
      },
      select: { id: true, orderNumber: true, total: true, tranId: true, paymentMethod: true },
    });

    if (cartIdToClear) {
      await tx.cartItem.deleteMany({ where: { cartId: cartIdToClear, savedForLater: false } });
    }

    return { ok: true, orderId: order.id, orderNumber: order.orderNumber, total: order.total, tranId: order.tranId, paymentMethod: order.paymentMethod };
  };

  try {
    return await db.$transaction(run);
  } catch (error) {
    if (error instanceof PlaceOrderAbort) return { ok: false, reason: error.reason };
    // Two retries can pass the lookup above at the same time; the unique index
    // decides the winner and the loser reads the committed order.
    if (idempotencyKey && isUniqueViolation(error)) {
      const existing = await prisma.order.findFirst({
        where: { idempotencyKey, userId },
        select: { id: true, orderNumber: true, total: true, tranId: true, paymentMethod: true },
      });
      if (existing) {
        return {
          ok: true,
          orderId: existing.id,
          orderNumber: existing.orderNumber,
          total: existing.total,
          tranId: existing.tranId,
          paymentMethod: existing.paymentMethod,
        };
      }
    }
    throw error;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';
}
