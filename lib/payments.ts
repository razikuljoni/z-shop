import { createHash } from 'node:crypto';
import { prisma } from './prisma';
import { siteUrl } from './site';

/**
 * SSLCommerz integration, fail-safe like Clerk/Gemini/Resend: without
 * SSLCOMMERZ_STORE_ID + SSLCOMMERZ_STORE_PASSWORD the option is hidden and
 * initiation is refused server-side. COD always remains available.
 *
 * Flow: placeOrder(paymentMethod=SSLCOMMERZ) -> order PENDING payment with
 * tranId = orderNumber -> initiate -> browser redirect to gateway ->
 * gateway POSTs our callback (+ IPN) -> signature check -> validation API
 * -> mark PAID (idempotent) or FAILED.
 */

export function sslcommerzConfigured(): boolean {
  return Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);
}

function isSandbox(): boolean {
  return process.env.SSLCOMMERZ_SANDBOX !== 'false';
}

function gatewayBase(): string {
  return isSandbox() ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com';
}

/** Integer paisa -> taka string with exactly two decimals, no float math. */
export function paisaToTakaString(paisa: number): string {
  if (!Number.isInteger(paisa) || paisa < 0) throw new Error(`Invalid paisa amount: ${paisa}`);
  return `${Math.trunc(paisa / 100)}.${String(paisa % 100).padStart(2, '0')}`;
}

export interface InitiationOrder {
  orderNumber: string;
  tranId: string;
  total: number;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  customerEmail: string;
}

/** Pure payload builder (unit-tested); network call lives in initiateSslcommerzPayment. */
export function buildInitiationForm(order: InitiationOrder): Record<string, string> {
  const base = siteUrl().replace(/\/$/, '');
  const callback = `${base}/api/payments/sslcommerz/callback`;
  return {
    store_id: process.env.SSLCOMMERZ_STORE_ID ?? '',
    signature_key: process.env.SSLCOMMERZ_STORE_PASSWORD ?? '',
    tran_id: order.tranId,
    success_url: `${callback}?outcome=success`,
    fail_url: `${callback}?outcome=fail`,
    cancel_url: `${callback}?outcome=cancel`,
    ipn_url: callback,
    total_amount: paisaToTakaString(order.total),
    currency: 'BDT',
    product_name: `Z Shop order ${order.orderNumber}`.slice(0, 255),
    product_category: 'general',
    product_profile: 'general',
    cus_name: order.shippingName.slice(0, 100),
    cus_email: order.customerEmail.slice(0, 100),
    cus_phone: order.shippingPhone.slice(0, 30),
    cus_add1: order.shippingAddress.slice(0, 255),
    cus_city: order.shippingCity.slice(0, 100),
    cus_country: 'Bangladesh',
    ship_name: order.shippingName.slice(0, 100),
    ship_add1: order.shippingAddress.slice(0, 255),
    ship_city: order.shippingCity.slice(0, 100),
    ship_country: 'Bangladesh',
    value_a: order.orderNumber,
  };
}

export type InitiateResult = { ok: true; url: string } | { ok: false; reason: 'not-configured' | 'gateway-error' };

export async function initiateSslcommerzPayment(order: InitiationOrder): Promise<InitiateResult> {
  if (!sslcommerzConfigured()) return { ok: false, reason: 'not-configured' };
  try {
    const body = new URLSearchParams(buildInitiationForm(order));
    const response = await fetch(`${gatewayBase()}/gwprocess/v4/api.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const data = (await response.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
    if (data.status === 'SUCCESS' && data.GatewayPageURL) return { ok: true, url: data.GatewayPageURL };
    console.warn('[payments] SSLCommerz initiation failed:', data.failedreason ?? data.status ?? response.status);
    return { ok: false, reason: 'gateway-error' };
  } catch (error) {
    console.warn('[payments] SSLCommerz initiation error:', error instanceof Error ? error.message : error);
    return { ok: false, reason: 'gateway-error' };
  }
}

/**
 * Verify the callback signature: md5(store_password + '&' + k=v&... for the
 * keys listed in verify_sign_key, in order). Returns false without a password.
 */
export function verifyCallbackSignature(form: Record<string, string>): boolean {
  const password = process.env.SSLCOMMERZ_STORE_PASSWORD;
  const verifySign = form.verify_sign;
  const verifyKey = form.verify_sign_key;
  if (!password || !verifySign || !verifyKey) return false;
  const pairs = verifyKey
    .split(',')
    .map((key) => key.trim())
    .filter(Boolean)
    .map((key) => `${key}=${form[key] ?? ''}`)
    .join('&');
  const expected = createHash('md5').update(`${password}&${pairs}`).digest('hex');
  return expected.toLowerCase() === verifySign.toLowerCase();
}

export interface ValidatedTransaction {
  status: string;
  amount: string;
  currency: string;
  tranId: string;
}

/** Server-to-server validation of val_id against the gateway (second factor). */
export async function validateTransaction(valId: string): Promise<ValidatedTransaction | null> {
  if (!sslcommerzConfigured() || !valId) return null;
  try {
    const params = new URLSearchParams({
      val_id: valId,
      store_id: process.env.SSLCOMMERZ_STORE_ID ?? '',
      store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD ?? '',
      v: '1',
      format: 'json',
    });
    const response = await fetch(`${gatewayBase()}/validator/api/validationserverAPI.php?${params}`);
    const data = (await response.json()) as { status?: string; amount?: string; currency?: string; tran_id?: string };
    if (!data.status) return null;
    return { status: data.status, amount: data.amount ?? '', currency: data.currency ?? '', tranId: data.tran_id ?? '' };
  } catch (error) {
    console.warn('[payments] validation call failed:', error instanceof Error ? error.message : error);
    return null;
  }
}

export type CallbackResult =
  | { ok: true; orderNumber: string; outcome: 'paid' | 'failed' | 'already-paid' }
  | { ok: false; reason: 'bad-signature' | 'not-found' | 'amount-mismatch' | 'validation-failed' | 'invalid-status' };

type Validator = (valId: string) => Promise<ValidatedTransaction | null>;

/**
 * Process a gateway callback/IPN form. Idempotent: a VALID callback for an
 * already-PAID order with the same val_id is a no-op. FAILED/CANCELLED mark
 * the payment FAILED (order remains; admin cancel restores stock as usual).
 * `deps.validate` is injectable for the DB check script.
 */
export async function processSslcommerzCallback(
  form: Record<string, string>,
  deps: { validate?: Validator } = {},
): Promise<CallbackResult> {
  if (!verifyCallbackSignature(form)) return { ok: false, reason: 'bad-signature' };

  const tranId = form.tran_id;
  if (!tranId) return { ok: false, reason: 'not-found' };
  const order = await prisma.order.findFirst({
    where: { tranId },
    select: { id: true, orderNumber: true, total: true, paymentStatus: true, valId: true },
  });
  if (!order) return { ok: false, reason: 'not-found' };

  const status = (form.status ?? '').toUpperCase();
  if (status === 'FAILED' || status === 'CANCELLED') {
    if (order.paymentStatus === 'PENDING') {
      await prisma.order.update({ where: { id: order.id }, data: { paymentStatus: 'FAILED' } });
    }
    return { ok: true, orderNumber: order.orderNumber, outcome: 'failed' };
  }
  if (status !== 'VALID') return { ok: false, reason: 'invalid-status' };

  if (order.paymentStatus === 'PAID' && order.valId && order.valId === form.val_id) {
    return { ok: true, orderNumber: order.orderNumber, outcome: 'already-paid' };
  }

  const validated = await (deps.validate ?? validateTransaction)(form.val_id ?? '');
  if (!validated || validated.status !== 'VALID') return { ok: false, reason: 'validation-failed' };
  if (validated.tranId !== tranId) return { ok: false, reason: 'validation-failed' };
  if (validated.currency !== 'BDT' || validated.amount !== paisaToTakaString(order.total)) {
    return { ok: false, reason: 'amount-mismatch' };
  }

  await prisma.order.update({
    where: { id: order.id },
    data: { paymentStatus: 'PAID', valId: form.val_id, paidAt: new Date() },
  });
  return { ok: true, orderNumber: order.orderNumber, outcome: 'paid' };
}
