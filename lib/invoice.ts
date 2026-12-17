import { escapeHtml } from './email';
import { formatBdt } from './money';
import { ORDER_STATUS_LABEL } from './order-lifecycle';
import type { OrderStatus } from '../prisma/generated/client';

export interface InvoiceOrder {
  orderNumber: string;
  createdAt: Date;
  status: OrderStatus;
  paymentMethod: 'COD' | 'SSLCOMMERZ';
  paymentStatus: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingZone: 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA';
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  total: number;
  couponCode: string | null;
  items: { title: string; variantName: string | null; sku: string; quantity: number; unitPrice: number; lineTotal: number }[];
}

/** Self-contained printable/downloadable HTML invoice (no external assets). */
export function buildInvoiceHtml(order: InvoiceOrder): string {
  const rows = order.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.title)}${item.variantName ? ` <small>(${escapeHtml(item.variantName)})</small>` : ''}<br><small>SKU ${escapeHtml(item.sku)}</small></td><td class="num">${item.quantity}</td><td class="num">${escapeHtml(formatBdt(item.unitPrice))}</td><td class="num">${escapeHtml(formatBdt(item.lineTotal))}</td></tr>`,
    )
    .join('');
  const discount = order.discount > 0
    ? `<tr><td colspan="3">Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ''}</td><td class="num">−${escapeHtml(formatBdt(order.discount))}</td></tr>`
    : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Invoice ${escapeHtml(order.orderNumber)}</title>
<style>body{font-family:Inter,Arial,sans-serif;color:#17201d;margin:32px;line-height:1.5}header{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;border-bottom:2px solid #0b5e57;padding-bottom:12px}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px}th,td{border-bottom:1px solid #dde3df;padding:8px;text-align:left}th{background:#eef1ef}.num{text-align:right;white-space:nowrap}.totals{max-width:320px;margin-left:auto}small{color:#5b6b64}.meta{margin-top:16px;font-size:14px}@media print{body{margin:12mm}}</style>
</head><body>
<header><div><h1>Z Shop — Invoice</h1><div>${escapeHtml(order.orderNumber)}</div></div><div><strong>Placed:</strong> ${escapeHtml(order.createdAt.toISOString().slice(0, 10))}<br><strong>Status:</strong> ${escapeHtml(ORDER_STATUS_LABEL[order.status])}</div></header>
<div class="meta"><strong>Deliver to:</strong> ${escapeHtml(order.shippingName)}, ${escapeHtml(order.shippingPhone)}<br>${escapeHtml(order.shippingAddress)}, ${escapeHtml(order.shippingCity)} (${escapeHtml(order.shippingZone === 'INSIDE_DHAKA' ? 'Inside Dhaka' : 'Outside Dhaka')})</div>
<div class="meta"><strong>Payment:</strong> ${order.paymentMethod === 'COD' ? 'Cash on delivery' : 'Online payment'} (${escapeHtml(order.paymentStatus)})</div>
<table><thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit</th><th class="num">Total</th></tr></thead><tbody>${rows}</tbody></table>
<table class="totals"><tbody><tr><td>Subtotal</td><td class="num">${escapeHtml(formatBdt(order.subtotal))}</td></tr>${discount}<tr><td>Delivery</td><td class="num">${escapeHtml(formatBdt(order.deliveryCharge))}</td></tr><tr><td><strong>Grand total</strong></td><td class="num"><strong>${escapeHtml(formatBdt(order.total))}</strong></td></tr></tbody></table>
</body></html>`;
}
