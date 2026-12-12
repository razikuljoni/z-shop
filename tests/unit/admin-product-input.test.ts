import { describe, expect, it } from 'vitest';
import { cleanCode, parseList, parseNonNegativeInt, parsePercent, parseTakaToPaisa } from '@/lib/admin-product-input';

describe('parseTakaToPaisa', () => {
  it('converts taka strings to paisa', () => {
    expect(parseTakaToPaisa('1200')).toBe(120000);
    expect(parseTakaToPaisa('1,299.50')).toBe(129950);
    expect(parseTakaToPaisa(' 0 ')).toBe(0);
  });
  it('rejects blank, negative, and non-numeric', () => {
    expect(parseTakaToPaisa('')).toBeNull();
    expect(parseTakaToPaisa('-5')).toBeNull();
    expect(parseTakaToPaisa('abc')).toBeNull();
  });
});

describe('parseNonNegativeInt / parsePercent', () => {
  it('parses ints', () => {
    expect(parseNonNegativeInt('42')).toBe(42);
    expect(parseNonNegativeInt('0')).toBe(0);
    expect(parseNonNegativeInt('-1')).toBeNull();
    expect(parseNonNegativeInt('1.5')).toBeNull();
  });
  it('enforces percent 1-100', () => {
    expect(parsePercent('10')).toBe(10);
    expect(parsePercent('100')).toBe(100);
    expect(parsePercent('0')).toBeNull();
    expect(parsePercent('101')).toBeNull();
  });
});

describe('parseList / cleanCode', () => {
  it('splits comma and newline lists', () => {
    expect(parseList('a, b\nc,, ')).toEqual(['a', 'b', 'c']);
    expect(parseList('')).toEqual([]);
  });
  it('normalises coupon codes', () => {
    expect(cleanCode(' welcome10 ')).toBe('WELCOME10');
  });
});
