'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { CART_COUPON_COOKIE, GUEST_CART_COOKIE, currentCartOwner } from '@/lib/cart-session';
import { checkoutPaymentMethods, loadCheckoutCart, previewCoupon, type CouponPreview } from '@/lib/checkout-data';
import { checkOrderRisk, verifyCaptcha } from '@/lib/checkout-guard';
import { CHECKOUT_ERRORS, type CheckoutFormState, type CheckoutFormValues } from '@/lib/checkout-form';
import { BD_DISTRICTS, zoneForDistrict } from '@/lib/bd-location';
import { normalizeBdPhone, isValidEmail } from '@/lib/validation';
import { placeOrder } from '@/lib/orders';
import { notifyAdminOrderPlaced, notifyOrderPlaced } from '@/lib/order-notifications';
import { initiateSslcommerzPayment, sslcommerzConfigured } from '@/lib/payments';
import { getStoreSettings } from '@/lib/store-settings';
import { prisma } from '@/lib/prisma';
import type { PaymentMethod } from '../../prisma/generated/client';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

export async function previewCheckoutCoupon(input: {
  code: string;
  buyNowVariantId?: string | null;
  buyNowQuantity?: number;
}): Promise<CouponPreview> {
  const { cart } = await loadCheckoutCart({
    buyNowVariantId: input.buyNowVariantId ?? null,
    buyNowQuantity: input.buyNowQuantity,
  });
  if (cart.lines.length === 0) return { ok: false, message: 'Your cart is empty.' };
  if (cart.hasIssues) return { ok: false, message: 'Fix unavailable items in your cart first.' };
  return previewCoupon(String(input.code ?? '').slice(0, 40), cart.subtotal);
}

export async function placeOrderAction(
  _previous: CheckoutFormState,
  formData: FormData,
): Promise<CheckoutFormState> {
  const values: CheckoutFormValues = {
    fullName: text(formData, 'fullName', 120),
    phone: text(formData, 'phone', 24),
    email: text(formData, 'email', 160),
    district: text(formData, 'district', 80),
    area: text(formData, 'area', 100),
    address: text(formData, 'address', 200),
    landmark: text(formData, 'landmark', 200),
    note: text(formData, 'note', 500),
  };
  const fieldErrors: NonNullable<CheckoutFormState['fieldErrors']> = {};

  // Honeypot: real customers never see or fill this field.
  if (text(formData, 'website', 100)) return { error: CHECKOUT_ERRORS.spam };

  const buyNowVariantId = text(formData, 'buyNowVariantId', 64) || null;
  const buyNowQuantityRaw = Number(text(formData, 'buyNowQty', 4));
  const buyNowQuantity = Number.isFinite(buyNowQuantityRaw) ? Math.max(1, Math.trunc(buyNowQuantityRaw)) : 1;
  const buyNow = buyNowVariantId ? { variantId: buyNowVariantId, quantity: buyNowQuantity } : null;

  const user = await getCurrentUser();
  const owner = await currentCartOwner();

  const normalizedPhone = normalizeBdPhone(values.phone);
  if (values.fullName.length < 2) fieldErrors.fullName = 'Enter your full name.';
  if (!normalizedPhone) fieldErrors.phone = 'Enter a valid Bangladeshi mobile number, e.g. 01712345678.';
  if (values.email && !isValidEmail(values.email)) fieldErrors.email = 'Enter a valid email address or leave it blank.';
  if (!(BD_DISTRICTS as readonly string[]).includes(values.district)) {
    fieldErrors.district = 'Select your district.';
  }
  if (values.address.length < 5) fieldErrors.address = 'Enter your full street address.';

  const rawPayment = text(formData, 'paymentMethod', 20);
  const settings = await getStoreSettings();
  const availablePayments = checkoutPaymentMethods(
    settings.sslcommerzEnabled && sslcommerzConfigured(),
    settings.codEnabled,
  ).map((method) => method.value);
  const paymentMethod: PaymentMethod = rawPayment === 'SSLCOMMERZ' ? 'SSLCOMMERZ' : 'COD';
  if (!availablePayments.includes(paymentMethod)) {
    fieldErrors.payment = CHECKOUT_ERRORS['payment-unavailable'];
  }
  if (paymentMethod === 'SSLCOMMERZ' && !values.email) {
    fieldErrors.email = 'Email is required for online payment.';
  }

  const couponCode = text(formData, 'couponCode', 40).toUpperCase() || null;
  if (couponCode) {
    const { cart } = await loadCheckoutCart({ buyNowVariantId, buyNowQuantity });
    if (cart.lines.length > 0) {
      const preview = await previewCoupon(couponCode, cart.subtotal);
      if (!preview.ok) fieldErrors.coupon = preview.message;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { error: CHECKOUT_ERRORS['invalid-input'], fieldErrors, values };
  }

  if (!(await verifyCaptcha(text(formData, 'cf-turnstile-response', 2048) || undefined))) {
    return { error: CHECKOUT_ERRORS['captcha-failed'], values };
  }

  if (paymentMethod === 'COD' && normalizedPhone) {
    const risk = await checkOrderRisk(normalizedPhone);
    if (risk) return { error: CHECKOUT_ERRORS[risk], fieldErrors: { phone: CHECKOUT_ERRORS[risk] }, values };
  }

  const shipping = {
    recipient: values.fullName,
    phone: normalizedPhone as string,
    line1: values.address,
    line2: values.landmark || null,
    city: values.district,
    area: values.area || null,
    zone: zoneForDistrict(values.district),
  };
  const note = values.note || null;
  const rawKey = text(formData, 'idempotencyKey', 64);
  const idempotencyKey = /^[A-Za-z0-9_-]{8,64}$/.test(rawKey) ? rawKey : null;

  const result = await placeOrder(
    user?.id ?? null,
    {
      guestToken: owner && 'guestToken' in owner ? owner.guestToken : null,
      shipping,
      couponCode,
      note,
      paymentMethod,
      idempotencyKey,
      buyNow,
      contactEmail: values.email || user?.email || null,
    },
  );
  if (!result.ok) {
    const mapped: Partial<Record<string, string>> = {
      'empty-cart': 'Your cart is empty.',
      'cart-has-issues': CHECKOUT_ERRORS['cart-has-issues'],
      'invalid-coupon': 'That coupon is not valid for this order.',
      'no-address': CHECKOUT_ERRORS['no-address'],
    };
    return {
      error: mapped[result.reason] ?? CHECKOUT_ERRORS['invalid-input'],
      fieldErrors: result.reason === 'invalid-coupon' ? { coupon: mapped[result.reason] } : undefined,
      values,
    };
  }

  if (user && formData.get('saveAddress') === 'on') {
    try {
      const existing = await prisma.address.findFirst({
        where: {
          userId: user.id,
          recipient: shipping.recipient,
          phone: shipping.phone,
          line1: shipping.line1,
          line2: shipping.line2,
          city: shipping.city,
          area: shipping.area,
        },
        select: { id: true },
      });
      if (!existing) {
        const count = await prisma.address.count({ where: { userId: user.id } });
        await prisma.address.create({
          data: {
            userId: user.id,
            label: null,
            recipient: shipping.recipient,
            phone: shipping.phone,
            line1: shipping.line1,
            line2: shipping.line2,
            city: shipping.city,
            area: shipping.area,
            zone: shipping.zone,
            postalCode: null,
            isDefault: count === 0,
          },
        });
      }
    } catch (error) {
      console.warn('[checkout] saving address failed:', error instanceof Error ? error.message : error);
    }
  }

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
  revalidatePath('/account/orders');
  revalidatePath('/account/addresses');
  await Promise.all([notifyOrderPlaced(result.orderId), notifyAdminOrderPlaced(result.orderId)]);

  if (paymentMethod === 'SSLCOMMERZ' && result.tranId) {
    const order = await prisma.order.findUnique({
      where: { id: result.orderId },
      select: {
        orderNumber: true,
        total: true,
        shippingName: true,
        shippingPhone: true,
        shippingAddress: true,
        shippingCity: true,
      },
    });
    if (order) {
      const initiated = await initiateSslcommerzPayment({
        orderNumber: order.orderNumber,
        tranId: result.tranId,
        total: order.total,
        shippingName: order.shippingName,
        shippingPhone: order.shippingPhone,
        shippingAddress: order.shippingAddress,
        shippingCity: order.shippingCity,
        customerEmail: values.email || user?.email || '',
      });
      if (initiated.ok) redirect(initiated.url);
    }
    await markRecentOrder(result.orderNumber);
    redirect(`/checkout/success?number=${encodeURIComponent(result.orderNumber)}&payment=pending`);
  }

  await markRecentOrder(result.orderNumber);
  redirect(`/checkout/success?number=${encodeURIComponent(result.orderNumber)}`);
}

async function markRecentOrder(orderNumber: string) {
  const store = await cookies();
  store.set('zshop_recent_order', orderNumber, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 24 * 60 * 60,
  });
  store.delete(CART_COUPON_COOKIE);
  const owner = await currentCartOwner();
  if (owner && 'guestToken' in owner) store.delete(GUEST_CART_COOKIE);
}
