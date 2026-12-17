import { prisma } from './prisma';
import { loadCurrentCart } from './cart-session';
import { MAX_QUANTITY_PER_LINE, unitPrice } from './cart-pricing';
import { couponDiscount, couponEligibility } from './checkout-pricing';
import { lineTotal } from './money';
import type { CartView } from './cart';
import type { PaymentMethod } from '../prisma/generated/client';

export interface CheckoutCart {
  cart: CartView;
  buyNowVariantId: string | null;
  buyNowQuantity: number;
}

/** Load the cart a checkout page/action will use: either Buy Now or the live cart (user or guest). */
export async function loadCheckoutCart(input: {
  buyNowVariantId?: string | null;
  buyNowQuantity?: number;
}): Promise<CheckoutCart> {
  const buyNowQuantity = Math.min(
    MAX_QUANTITY_PER_LINE,
    Math.max(1, Math.trunc(Number(input.buyNowQuantity ?? 1)) || 1),
  );
  const loaded = await loadCurrentCart();
  if (!input.buyNowVariantId) {
    return { cart: loaded, buyNowVariantId: null, buyNowQuantity };
  }

  const variant = await prisma.variant.findUnique({
    where: { id: input.buyNowVariantId },
    include: {
      product: { select: { id: true, slug: true, title: true, status: true, basePrice: true, images: true } },
    },
  });
  if (!variant || variant.product.status !== 'ACTIVE') {
    return {
      cart: { lines: [], saved: [], subtotal: 0, itemCount: 0, hasIssues: false },
      buyNowVariantId: null,
      buyNowQuantity,
    };
  }
  const unit = unitPrice(variant.product.basePrice, variant.priceDelta);
  const issue = buyNowQuantity > variant.stock ? ('over-stock' as const) : null;
  const total = lineTotal(unit, buyNowQuantity);
  return {
    cart: {
      lines: [
        {
          id: 'buy-now',
          variantId: variant.id,
          productSlug: variant.product.slug,
          title: variant.product.title,
          variantName: variant.name,
          sku: variant.sku,
          image: variant.product.images[0] ?? null,
          quantity: buyNowQuantity,
          unitPrice: unit,
          total,
          stock: variant.stock,
          issue,
        },
      ],
      saved: [],
      subtotal: total,
      itemCount: buyNowQuantity,
      hasIssues: issue !== null,
    },
    buyNowVariantId: variant.id,
    buyNowQuantity,
  };
}

export type CouponPreview =
  | { ok: true; code: string; discount: number }
  | { ok: false; message: string };

export const COUPON_ERROR_MESSAGE: Record<string, string> = {
  invalid: 'That coupon code is not valid.',
  inactive: 'That coupon is not active.',
  expired: 'That coupon has expired.',
  exhausted: 'That coupon has reached its usage limit.',
  'min-subtotal': "Your order doesn't meet this coupon's minimum spend.",
};

/** Re-check a coupon against the server subtotal without reserving it. */
export async function previewCoupon(code: string, subtotal: number): Promise<CouponPreview> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { ok: false, message: 'Enter a coupon code.' };
  const coupon = await prisma.coupon.findUnique({
    where: { code: normalized },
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
  if (!coupon) return { ok: false, message: COUPON_ERROR_MESSAGE.invalid };
  if (!coupon.isActive) return { ok: false, message: COUPON_ERROR_MESSAGE.inactive };
  if (coupon.expiresAt && coupon.expiresAt.getTime() <= Date.now()) {
    return { ok: false, message: COUPON_ERROR_MESSAGE.expired };
  }
  if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
    return { ok: false, message: COUPON_ERROR_MESSAGE.exhausted };
  }
  if (subtotal < coupon.minSubtotal) return { ok: false, message: COUPON_ERROR_MESSAGE['min-subtotal'] };
  if (!couponEligibility(coupon, subtotal)) return { ok: false, message: COUPON_ERROR_MESSAGE.invalid };
  return { ok: true, code: coupon.code, discount: couponDiscount(coupon, subtotal) };
}

export interface CheckoutTotals {
  subtotal: number;
  discount: number;
  delivery: number;
  total: number;
}

/** Public payment methods available at checkout. Online payment stays off until verified. */
export function checkoutPaymentMethods(
  sslcommerzEnabled: boolean,
  codEnabled = true,
): { value: PaymentMethod; label: string }[] {
  const methods: { value: PaymentMethod; label: string }[] = [];
  if (codEnabled) methods.push({ value: 'COD', label: 'Cash on delivery' });
  if (sslcommerzEnabled) methods.push({ value: 'SSLCOMMERZ', label: 'Card / mobile banking (SSLCommerz)' });
  return methods;
}
