'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { placeOrder, type InlineShipping } from '@/lib/orders';
import { notifyOrderPlaced } from '@/lib/order-notifications';
import type { DeliveryZone } from '../../prisma/generated/client';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function fail(reason: string): never {
  redirect(`/checkout?error=${encodeURIComponent(reason)}`);
}

export async function placeOrderAction(formData: FormData) {
  const user = await requireAccountUser();

  const addressId = text(formData, 'addressId', 64) || null;
  const couponCode = text(formData, 'couponCode', 40) || null;
  const note = text(formData, 'note', 500) || null;

  let shipping: InlineShipping | null = null;
  if (!addressId) {
    const recipient = text(formData, 'recipient', 120);
    const phone = text(formData, 'phone', 20);
    const line1 = text(formData, 'line1', 200);
    const line2 = text(formData, 'line2', 200);
    const city = text(formData, 'city', 100);
    const area = text(formData, 'area', 100);
    const zoneValue = text(formData, 'zone', 20);
    if (!recipient || !phone || !line1 || !city) fail('invalid-input');
    if (!/^[0-9+\-\s]{6,20}$/.test(phone)) fail('invalid-input');
    if (zoneValue !== 'INSIDE_DHAKA' && zoneValue !== 'OUTSIDE_DHAKA') fail('invalid-input');
    const zone: DeliveryZone = zoneValue;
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

  const result = await placeOrder(user.id, { addressId, shipping, couponCode, note });
  if (!result.ok) fail(result.reason);

  // After commit only; best-effort and a no-op without Resend keys.
  await notifyOrderPlaced(result.orderId);

  revalidatePath('/cart');
  revalidatePath('/', 'layout');
  revalidatePath('/account/orders');
  redirect(`/checkout/success?number=${encodeURIComponent(result.orderNumber)}`);
}
