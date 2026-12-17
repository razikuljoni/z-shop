/** Normalize a Bangladeshi mobile number (01X... or +8801X...) to 01XXXXXXXXX, or return null. */
export function normalizeBdPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  const match = /^(?:\+?880|0)(1[3-9]\d{8})$/.exec(cleaned);
  return match ? `0${match[1]}` : null;
}

export function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}
