export type ReturnReasonResult =
  | { ok: true; value: string }
  | { ok: false; reason: 'invalid-reason' };

/** Pure rule: a return reason is required text, 3–500 chars trimmed. */
export function validateReturnReason(raw: unknown): ReturnReasonResult {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (value.length < 3 || value.length > 500) return { ok: false, reason: 'invalid-reason' };
  return { ok: true, value };
}
