import { NextResponse } from 'next/server';
import { processSslcommerzCallback } from '@/lib/payments';
import { notifyOrderStatus } from '@/lib/order-notifications';
import { prisma } from '@/lib/prisma';

/**
 * SSLCommerz browser callbacks (success/fail/cancel) and server IPN all land
 * here (see buildInitiationForm). Browser calls redirect to a friendly page;
 * IPN calls (no ?outcome=) get a plain 200.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const outcome = url.searchParams.get('outcome');

  let form: Record<string, string> = {};
  try {
    const data = await request.formData();
    for (const [key, value] of data.entries()) {
      if (typeof value === 'string') form[key] = value;
    }
  } catch {
    form = {};
  }

  const result = await processSslcommerzCallback(form);

  const orderNumber = result.ok ? result.orderNumber : (form.value_a ?? form.tran_id ?? '');
  if (result.ok && result.outcome === 'paid') {
    const order = await prisma.order.findUnique({ where: { orderNumber }, select: { id: true } });
    if (order) await notifyOrderStatus(order.id);
  }

  if (!outcome) {
    // IPN: acknowledge with 200 regardless; details are logged server-side.
    return new NextResponse(result.ok ? 'OK' : 'REJECTED', { status: 200 });
  }

  if (result.ok && result.outcome !== 'failed' && orderNumber) {
    return NextResponse.redirect(new URL(`/checkout/success?number=${encodeURIComponent(orderNumber)}`, request.url));
  }
  if (result.ok && result.outcome === 'failed' && orderNumber) {
    return NextResponse.redirect(
      new URL(`/checkout/success?number=${encodeURIComponent(orderNumber)}&payment=failed`, request.url),
    );
  }
  return NextResponse.redirect(new URL('/checkout?error=payment-failed', request.url));
}
