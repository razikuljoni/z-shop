import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildInitiationForm,
  paisaToTakaString,
  sslcommerzConfigured,
  verifyCallbackSignature,
  type InitiationOrder,
} from '@/lib/payments';

const order: InitiationOrder = {
  orderNumber: 'ZS-20261212-ABC123',
  tranId: 'ZS-20261212-ABC123',
  total: 149991,
  shippingName: 'Ayesha Rahman',
  shippingPhone: '01700000000',
  shippingAddress: 'House 1, Road 2',
  shippingCity: 'Dhaka',
  customerEmail: 'ayesha@example.com',
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('paisaToTakaString', () => {
  it('formats taka with exactly two decimals, no float rounding', () => {
    expect(paisaToTakaString(0)).toBe('0.00');
    expect(paisaToTakaString(5)).toBe('0.05');
    expect(paisaToTakaString(149991)).toBe('1499.91');
    expect(paisaToTakaString(120000)).toBe('1200.00');
    expect(() => paisaToTakaString(-1)).toThrow();
    expect(() => paisaToTakaString(1.5)).toThrow();
  });
});

describe('sslcommerzConfigured', () => {
  it('needs both store id and password', () => {
    vi.stubEnv('SSLCOMMERZ_STORE_ID', '');
    vi.stubEnv('SSLCOMMERZ_STORE_PASSWORD', '');
    expect(sslcommerzConfigured()).toBe(false);
    vi.stubEnv('SSLCOMMERZ_STORE_ID', 'testbox');
    expect(sslcommerzConfigured()).toBe(false);
    vi.stubEnv('SSLCOMMERZ_STORE_PASSWORD', 'secret');
    expect(sslcommerzConfigured()).toBe(true);
  });
});

describe('buildInitiationForm', () => {
  it('builds gateway fields with taka amount and callback URLs', () => {
    vi.stubEnv('SSLCOMMERZ_STORE_ID', 'testbox');
    vi.stubEnv('SSLCOMMERZ_STORE_PASSWORD', 'secret');
    const form = buildInitiationForm(order);
    expect(form.store_id).toBe('testbox');
    expect(form.tran_id).toBe(order.tranId);
    expect(form.total_amount).toBe('1499.91');
    expect(form.currency).toBe('BDT');
    expect(form.success_url).toContain('/api/payments/sslcommerz/callback?outcome=success');
    expect(form.ipn_url).toContain('/api/payments/sslcommerz/callback');
    expect(form.cus_email).toBe('ayesha@example.com');
  });
});

describe('verifyCallbackSignature', () => {
  const password = 'topsecret';
  const base = { tran_id: 'T1', amount: '100.00', currency: 'BDT', status: 'VALID', val_id: 'V1' };
  const sign = (form: Record<string, string>, keys: string[]) =>
    createHash('md5')
      .update(`${password}&${keys.map((k) => `${k}=${form[k]}`).join('&')}`)
      .digest('hex');

  it('accepts a correctly signed callback', () => {
    vi.stubEnv('SSLCOMMERZ_STORE_PASSWORD', password);
    const keys = ['amount', 'currency', 'tran_id', 'val_id'];
    const form = { ...base, verify_sign_key: keys.join(','), verify_sign: sign(base, keys) };
    expect(verifyCallbackSignature(form)).toBe(true);
  });

  it('rejects tampered amounts and missing fields', () => {
    vi.stubEnv('SSLCOMMERZ_STORE_PASSWORD', password);
    const keys = ['amount', 'currency', 'tran_id', 'val_id'];
    const form = { ...base, verify_sign_key: keys.join(','), verify_sign: sign(base, keys) };
    expect(verifyCallbackSignature({ ...form, amount: '1.00' })).toBe(false);
    expect(verifyCallbackSignature({ ...form, verify_sign: '' })).toBe(false);
    vi.stubEnv('SSLCOMMERZ_STORE_PASSWORD', '');
    expect(verifyCallbackSignature(form)).toBe(false);
  });
});
