import { assertPaisa, lineTotal, sumPaisa } from './money';

/** Per-line ceiling; stock can be higher but a single cart line never exceeds this. */
export const MAX_QUANTITY_PER_LINE = 10;

/** Variant price is a delta over the product base price, both integer paisa. */
export function unitPrice(basePrice: number, priceDelta: number): number {
  assertPaisa(basePrice);
  assertPaisa(priceDelta);
  return basePrice + priceDelta;
}

/**
 * Clamp a requested quantity to what can actually be bought.
 * Returns 0 when the variant has no stock or the request is below 1.
 */
export function clampQuantity(requested: number, stock: number, max = MAX_QUANTITY_PER_LINE): number {
  const amount = Number.isFinite(requested) ? Math.trunc(requested) : 0;
  const available = Number.isFinite(stock) ? Math.trunc(stock) : 0;
  if (amount < 1 || available < 1) return 0;
  return Math.min(amount, available, max);
}

/** Sum two cart quantities (e.g. guest merge into user cart), clamped to stock and the line cap. */
export function combinedQuantity(existing: number, incoming: number, stock: number): number {
  return clampQuantity(existing + incoming, stock);
}

/** Cart subtotal from lines already priced server-side. */
export function cartSubtotal(lines: readonly { unitPrice: number; quantity: number }[]): number {
  return sumPaisa(lines.map((line) => lineTotal(line.unitPrice, line.quantity)));
}
