import { describe, expect, it } from 'vitest';
import { validateReviewInput } from '@/lib/review-input';

describe('validateReviewInput', () => {
  it('accepts a normal review and trims fields', () => {
    expect(validateReviewInput({ rating: 5, title: '  Great  ', body: '  Works well. ' })).toEqual({
      ok: true,
      value: { rating: 5, title: 'Great', body: 'Works well.' },
    });
  });

  it('treats a blank title as no title', () => {
    expect(validateReviewInput({ rating: 4, title: '   ', body: 'Solid build' })).toMatchObject({
      ok: true,
      value: { rating: 4, title: null },
    });
  });

  it('rejects out-of-range and fractional ratings', () => {
    for (const rating of [0, 6, 3.5, -1, 'five', undefined]) {
      expect(validateReviewInput({ rating, body: 'Long enough body' })).toEqual({
        ok: false,
        reason: 'invalid-rating',
      });
    }
  });

  it('rejects empty/short and overlong bodies and overlong titles', () => {
    expect(validateReviewInput({ rating: 5, body: 'hi' })).toEqual({ ok: false, reason: 'invalid-body' });
    expect(validateReviewInput({ rating: 5, body: '   ' })).toEqual({ ok: false, reason: 'invalid-body' });
    expect(validateReviewInput({ rating: 5, body: 'x'.repeat(2001) })).toEqual({
      ok: false,
      reason: 'invalid-body',
    });
    expect(validateReviewInput({ rating: 5, title: 't'.repeat(121), body: 'Long enough body' })).toEqual({
      ok: false,
      reason: 'invalid-title',
    });
  });
});
