import { prisma } from './prisma';
import { normalizeBdPhone } from './validation';

export type GuardFailure = 'blocked-phone' | 'rate-limited' | 'captcha-failed';

const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_ORDERS_PER_WINDOW = 4;
const MAX_CANCELLED_ORDERS = 2;

function blockedPhones(): Set<string> {
  return new Set(
    (process.env.COD_PHONE_BLOCKLIST ?? '')
      .split(',')
      .map((entry) => normalizeBdPhone(entry))
      .filter((entry): entry is string => Boolean(entry)),
  );
}

/**
 * Lightweight COD abuse controls: blocklist, recent-order rate limit, and a
 * refusal proxy (repeated cancelled orders on the same number).
 */
export async function checkOrderRisk(phone: string): Promise<GuardFailure | null> {
  if (blockedPhones().has(phone)) return 'blocked-phone';
  const since = new Date(Date.now() - RATE_WINDOW_MS);
  const [recent, cancelled] = await Promise.all([
    prisma.order.count({ where: { shippingPhone: phone, createdAt: { gte: since } } }),
    prisma.order.count({ where: { shippingPhone: phone, status: 'CANCELLED' } }),
  ]);
  if (recent >= MAX_ORDERS_PER_WINDOW) return 'rate-limited';
  if (cancelled >= MAX_CANCELLED_ORDERS) return 'blocked-phone';
  return null;
}

/** Verify a Cloudflare Turnstile token when CAPTCHA is configured. */
export async function verifyCaptcha(token: string | undefined): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token) return false;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }),
    });
    if (!response.ok) return false;
    const payload = (await response.json()) as { success?: boolean };
    return payload.success === true;
  } catch {
    return false;
  }
}

export function captchaSiteKey(): string {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';
}
