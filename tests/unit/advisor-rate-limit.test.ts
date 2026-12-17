import { describe, expect, it } from 'vitest';
import { ADVISOR_MAX_REQUESTS, ADVISOR_WINDOW_MS, advisorClientKey, consumeAdvisorQuota, resetAdvisorQuota } from '@/lib/advisor-quota';

describe('advisorClientKey', () => {
  it('uses the first forwarded IP', () => {
    const headers = new Headers({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' });
    expect(advisorClientKey(headers)).toBe('1.2.3.4');
  });

  it('falls back to x-real-ip then anonymous', () => {
    expect(advisorClientKey(new Headers())).toBe('anonymous');
    expect(advisorClientKey(new Headers({ 'x-real-ip': '9.9.9.9' }))).toBe('9.9.9.9');
  });
});

describe('consumeAdvisorQuota', () => {
  it('allows up to ADVISOR_MAX_REQUESTS then rate-limits', () => {
    resetAdvisorQuota();
    const key = 'k1';
    for (let i = 0; i < ADVISOR_MAX_REQUESTS; i += 1) {
      const result = consumeAdvisorQuota(key, 1_000);
      expect(result.allowed).toBe(true);
      expect(result.retryAfterSeconds).toBe(0);
    }
    const blocked = consumeAdvisorQuota(key, 2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('resets the window after it expires', () => {
    resetAdvisorQuota();
    const key = 'k2';
    for (let i = 0; i < ADVISOR_MAX_REQUESTS; i += 1) consumeAdvisorQuota(key, 1_000);
    expect(consumeAdvisorQuota(key, 1_000 + ADVISOR_WINDOW_MS + 1).allowed).toBe(true);
  });

  it('tracks keys independently', () => {
    resetAdvisorQuota();
    const key = 'k3';
    for (let i = 0; i < ADVISOR_MAX_REQUESTS; i += 1) consumeAdvisorQuota(key, 1_000);
    expect(consumeAdvisorQuota('other', 1_000).allowed).toBe(true);
  });
});
