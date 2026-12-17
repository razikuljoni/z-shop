import { formatBdt } from './money';

/**
 * Transactional email via the Resend HTTP API (no SDK dependency).
 * When RESEND_API_KEY / EMAIL_FROM are unset, sending is a no-op that
 * reports `skipped` — the store runs exactly like the optional-Gemini path.
 */
export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && (process.env.EMAIL_FROM || process.env.RESEND_FROM));
}

function fromAddress(): string {
  return process.env.EMAIL_FROM || process.env.RESEND_FROM || '';
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export interface OrderEmailItem {
  title: string;
  variantName: string | null;
  quantity: number;
  lineTotal: number;
}

export interface OrderEmailData {
  orderNumber: string;
  total: number;
  discount: number;
  deliveryCharge: number;
  subtotal: number;
  items: OrderEmailItem[];
  shippingName: string;
  shippingCity: string;
  statusLabel?: string;
  paymentNote?: string;
}

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
}

function orderLines(data: OrderEmailData): { html: string; text: string } {
  const html = data.items
    .map(
      (item) =>
        `<tr><td style="padding:4px 0">${escapeHtml(item.title)}${item.variantName ? ` (${escapeHtml(item.variantName)})` : ''} × ${item.quantity}</td><td style="padding:4px 0;text-align:right">${escapeHtml(formatBdt(item.lineTotal))}</td></tr>`,
    )
    .join('');
  const text = data.items
    .map((item) => `- ${item.title}${item.variantName ? ` (${item.variantName})` : ''} x ${item.quantity} — ${formatBdt(item.lineTotal)}`)
    .join('\n');
  return { html, text };
}

function totalsText(data: OrderEmailData): string {
  return [
    `Subtotal: ${formatBdt(data.subtotal)}`,
    data.discount > 0 ? `Discount: -${formatBdt(data.discount)}` : null,
    `Delivery: ${formatBdt(data.deliveryCharge)}`,
    `Total: ${formatBdt(data.total)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildOrderPlacedEmail(data: OrderEmailData): BuiltEmail {
  const lines = orderLines(data);
  return {
    subject: `Your Z Shop order ${data.orderNumber} is placed`,
    text: [
      `Hi ${data.shippingName},`,
      ``,
      `Your cash-on-delivery order ${data.orderNumber} is placed and pending confirmation. We will call to confirm before dispatch.`,
      ``,
      lines.text,
      ``,
      totalsText(data),
      ``,
      `Deliver to: ${data.shippingName}, ${data.shippingCity}`,
      data.paymentNote ?? `Payment: cash on delivery — please keep ${formatBdt(data.total)} ready.`,
    ].join('\n'),
    html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto">
      <h1 style="font-size:20px">Order ${escapeHtml(data.orderNumber)} placed</h1>
      <p>Hi ${escapeHtml(data.shippingName)}, your cash-on-delivery order is pending confirmation. We will call to confirm before dispatch.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${lines.html}</table>
      <p style="font-size:14px;white-space:pre-line">${escapeHtml(totalsText(data))}</p>
      <p style="font-size:14px">Deliver to: ${escapeHtml(data.shippingName)}, ${escapeHtml(data.shippingCity)}</p>
      <p style="font-size:14px">${escapeHtml(data.paymentNote ?? `Payment: cash on delivery — please keep ${formatBdt(data.total)} ready.`)}</p>
    </div>`,
  };
}

export function buildOrderStatusEmail(data: OrderEmailData): BuiltEmail {
  const lines = orderLines(data);
  const status = data.statusLabel ?? 'updated';
  return {
    subject: `Z Shop order ${data.orderNumber}: ${status}`,
    text: [
      `Hi ${data.shippingName},`,
      ``,
      `Your order ${data.orderNumber} is now: ${status}.`,
      ``,
      lines.text,
      ``,
      totalsText(data),
    ].join('\n'),
    html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto">
      <h1 style="font-size:20px">Order ${escapeHtml(data.orderNumber)}: ${escapeHtml(status)}</h1>
      <p>Hi ${escapeHtml(data.shippingName)}, your order status has changed.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${lines.html}</table>
      <p style="font-size:14px;white-space:pre-line">${escapeHtml(totalsText(data))}</p>
    </div>`,
  };
}

export type SendResult = { sent: true } | { sent: false; reason: 'not-configured' | 'no-recipient' | 'send-failed' };

/** Best-effort send. Never throws: email must never break checkout or admin actions. */
export async function sendEmail(input: { to: string | null | undefined } & BuiltEmail): Promise<SendResult> {
  if (!emailConfigured()) return { sent: false, reason: 'not-configured' };
  if (!input.to) return { sent: false, reason: 'no-recipient' };

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress(),
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!response.ok) {
      console.warn(`[email] Resend rejected message: HTTP ${response.status}`);
      return { sent: false, reason: 'send-failed' };
    }
    return { sent: true };
  } catch (error) {
    console.warn('[email] Resend request failed:', error instanceof Error ? error.message : error);
    return { sent: false, reason: 'send-failed' };
  }
}


export function buildAdminNewOrderEmail(data: OrderEmailData): BuiltEmail {
  const lines = orderLines(data);
  const statusNote = data.paymentNote ?? 'Payment: cash on delivery';
  return {
    subject: `New order ${data.orderNumber} — ${formatBdt(data.total)} — ${data.shippingName}`,
    text: [
      `New order ${data.orderNumber} from ${data.shippingName}.`,
      statusNote,
      ``,
      lines.text,
      ``,
      totalsText(data),
      ``,
      `Confirm the order from the admin dashboard: ${process.env.NEXT_PUBLIC_APP_URL ?? ''}/admin`,
    ].join('\n'),
    html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto">
      <h1 style="font-size:20px">New order ${escapeHtml(data.orderNumber)}</h1>
      <p><strong>${escapeHtml(data.shippingName)}</strong> — ${escapeHtml(statusNote)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${lines.html}</table>
      <p style="font-size:14px;white-space:pre-line">${escapeHtml(totalsText(data))}</p>
      <p style="font-size:14px"><a href="${escapeHtml((process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, ''))}/admin">Open admin dashboard</a></p>
    </div>`,
  };
}
