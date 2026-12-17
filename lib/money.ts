/**
 * Money helpers. All amounts are integer paisa (1 BDT = 100 paisa).
 * Never do arithmetic on floating-point taka; convert at the boundary with `toPaisa`.
 */
export const PAISA_PER_TAKA = 100;

/** Integer paisa, non-negative. Throws on invalid input. */
export function assertPaisa(value: number): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Invalid paisa amount: ${value}`);
  }
  return value;
}

/** Convert a taka amount (e.g. 19.99) to integer paisa. Boundary/seed use only. */
export function toPaisa(taka: number): number {
  if (!Number.isFinite(taka) || taka < 0) {
    throw new Error(`Invalid taka amount: ${taka}`);
  }
  return Math.round(taka * PAISA_PER_TAKA);
}

/** Render integer paisa as BDT, always two decimals: 123456 -> "৳1,234.56". */
export function formatBdt(paisa: number): string {
  assertPaisa(paisa);
  const whole = Math.trunc(paisa / PAISA_PER_TAKA).toLocaleString('en-US');
  const fraction = String(paisa % PAISA_PER_TAKA).padStart(2, '0');
  return `৳${whole}.${fraction}`;
}

/** Customer-facing price: omits .00 and keeps paisa only when non-zero. */
export function formatPrice(paisa: number): string {
  assertPaisa(paisa);
  const whole = Math.trunc(paisa / PAISA_PER_TAKA).toLocaleString('en-US');
  const remainder = paisa % PAISA_PER_TAKA;
  return remainder === 0 ? `৳${whole}` : `৳${whole}.${String(remainder).padStart(2, '0')}`;
}

/** Percentage of an amount, rounded half-up to whole paisa. */
export function percentOf(amountPaisa: number, percent: number): number {
  assertPaisa(amountPaisa);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error(`Invalid percentage: ${percent}`);
  }
  return Math.round((amountPaisa * percent) / 100);
}

/** Price times quantity. */
export function lineTotal(unitPricePaisa: number, quantity: number): number {
  assertPaisa(unitPricePaisa);
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new Error(`Invalid quantity: ${quantity}`);
  }
  return unitPricePaisa * quantity;
}

/** Sum of paisa amounts. */
export function sumPaisa(amounts: readonly number[]): number {
  return amounts.reduce((total, amount) => total + assertPaisa(amount), 0);
}
