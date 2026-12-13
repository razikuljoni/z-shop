import { randomUUID } from 'node:crypto';
import { prisma } from './prisma';
import { unitPrice } from './cart-pricing';
import { couponDiscount, couponEligibility, orderTotals } from './checkout-pricing';
import { lineTotal } from './money';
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
  userId: string,
  input: { addressId?: string | null; shipping?: InlineShipping | null; couponCode?: string | null; note?: string | null; paymentMethod?: PaymentMethod },
  db: Pick<PrismaClient, '$transaction'> = prisma,
): Promise<PlaceOrderResult> {
  const couponCode = input.couponCode?.trim().toUpperCase() || null;

  const run = async (tx: Prisma.TransactionClient): Promise<PlaceOrderResult> => {
    // Serialize concurrent submits on the same cart. Without the row lock two
    // requests can both consume it (and its stock) into two separate orders.
    await tx.$queryRaw`SELECT "id" FROM "Cart" WHERE "userId" = ${userId} FOR UPDATE`;

    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: { select: { status: true, basePrice: true, title: true } },
            variant: { select: { name: true, sku: true, priceDelta: true, stock: true } },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) throw new PlaceOrderAbort('empty-cart');

    // Re-validate every line against live catalog state inside the transaction.
    const lines: { productId: string; variantId: string; title: string; variantName: string; sku: string; unit: number; quantity: number; total: number }[] = [];
    let subtotal = 0;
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

    // Resolve shipping snapshot.
    let shipping: InlineShipping | null = input.shipping ?? null;
    if (input.addressId) {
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
    if (!shipping) {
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
    }

    const totals = orderTotals(subtotal, discount, shipping.zone);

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

    if (coupon) {
      await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
    }

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return { ok: true, orderId: order.id, orderNumber: order.orderNumber, total: order.total, tranId: order.tranId, paymentMethod: order.paymentMethod };
  };

  try {
    return await db.$transaction(run);
  } catch (error) {
    if (error instanceof PlaceOrderAbort) return { ok: false, reason: error.reason };
    throw error;
  }
}
