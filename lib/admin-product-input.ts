import { toPaisa } from './money';

/** Parse a taka form field ("1200", "1,299.50") into paisa, or null when invalid/blank handling differs by caller. */
export function parseTakaToPaisa(raw: string): number | null {
  const cleaned = raw.trim().replaceAll(',', '');
  if (!cleaned) return null;
  const taka = Number(cleaned);
  if (!Number.isFinite(taka) || taka < 0) return null;
  return toPaisa(taka);
}

export function parseNonNegativeInt(raw: string): number | null {
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < 0) return null;
  return value;
}

export function parsePercent(raw: string): number | null {
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < 1 || value > 100) return null;
  return value;
}

/** Split a comma/newline list (images, features) into trimmed non-empty entries. */
export function parseList(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export function cleanCode(raw: string): string {
  return raw.trim().toUpperCase().slice(0, 40);
}
