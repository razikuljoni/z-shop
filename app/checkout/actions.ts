'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { placeOrder, type InlineShipping } from '@/lib/orders';
import { notifyOrderPlaced } from '@/lib/order-notifications';
import { initiateSslcommerzPayment, sslcommerzConfigured } from '@/lib/payments';
import { prisma } from '@/lib/prisma';
import type { DeliveryZone, PaymentMethod } from '../../prisma/generated/client';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}


export async function placeOrderAction(formData: FormData) {
  const user = await requireAccountUser();
  const buyNowVariantId = text(formData, 'buyNowVariantId', 64) || null;
  const buyNowQuantityRaw = Number(text(formData, 'buyNowQuantity', 4));
  const buyNowQuantity = Number.isFinite(buyNowQuantityRaw) ? Math.trunc(buyNowQuantityRaw) : 1;
  const buyNow = buyNowVariantId ? { variantId: buyNowVariantId, quantity: buyNowQuantity } : null;
  const buyNowQuery = buyNowVariantId
    ? `&buyNow=${encodeURIComponent(buyNowVariantId)}&qty=${encodeURIComponent(String(buyNowQuantity))}`
    : '';
  const fail = (reason: string): never => {
    redirect(`/checkout?error=${encodeURIComponent(reason)}${buyNowQuery}`);
  };

  const addressId = text(formData, 'addressId', 64) || null;
  const couponCode = text(formData, 'couponCode', 40) || null;
  const note = text(formData, 'note', 500) || null;
  const rawKey = text(formData, 'idempotencyKey', 64);
  const idempotencyKey = /^[A-Za-z0-9_-]{8,64}$/.test(rawKey) ? rawKey : null;
  const paymentRaw = text(formData, 'paymentMethod', 20);
  const paymentMethod: PaymentMethod = paymentRaw === 'SSLCOMMERZ' ? 'SSLCOMMERZ' : 'COD';
  if (paymentMethod === 'SSLCOMMERZ' && !sslcommerzConfigured()) return fail('payment-unavailable');

  let shipping: InlineShipping | null = null;
  if (!addressId) {
    const recipient = text(formData, 'recipient', 120);
    const phone = text(formData, 'phone', 20);
    const line1 = text(formData, 'line1', 200);
    const line2 = text(formData, 'line2', 200);
    const city = text(formData, 'city', 100);
    const area = text(formData, 'area', 100);
    const zoneValue = text(formData, 'zone', 20);
    if (!recipient || !phone || !line1 || !city) return fail('invalid-input');
    if (!/^[0-9+\-\s]{6,20}$/.test(phone)) return fail('invalid-input');
    if (zoneValue !== 'INSIDE_DHAKA' && zoneValue !== 'OUTSIDE_DHAKA') return fail('invalid-input');
    const zone: DeliveryZone = zoneValue === 'OUTSIDE_DHAKA' ? 'OUTSIDE_DHAKA' : 'INSIDE_DHAKA';
    shipping = {
      recipient,
      phone,
      line1,
      line2: line2 || null,
      city,
      area: area || null,
      zone,
    };
  }

  const result = await placeOrder(user.id, {
    addressId,
    shipping,
    couponCode,
    note,
    paymentMethod,
    idempotencyKey,
    buyNow,
  });
  if (!result.ok) return fail(result.reason);

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
  revalidatePath('/account/orders');

  if (paymentMethod === 'SSLCOMMERZ' && result.tranId) {
    const order = await prisma.order.findUnique({
      where: { id: result.orderId },
      select: { orderNumber: true, total: true, shippingName: true, shippingPhone: true, shippingAddress: true, shippingCity: true },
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
        customerEmail: user.email,
      });
      if (initiated.ok) redirect(initiated.url);
    }
    // Initiation failed: the (unpaid) order exists; send the customer to its
    // confirmation page which shows the pending-payment state.
    redirect(`/checkout/success?number=${encodeURIComponent(result.orderNumber)}&payment=pending`);
  }

  // After commit only; best-effort and a no-op without Resend keys.
  await notifyOrderPlaced(result.orderId);

  redirect(`/checkout/success?number=${encodeURIComponent(result.orderNumber)}`);
}
