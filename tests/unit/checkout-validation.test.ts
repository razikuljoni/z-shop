import { describe, expect, it } from 'vitest';
import { normalizeBdPhone, isValidEmail } from '@/lib/validation';
import { BD_DISTRICTS, zoneForDistrict } from '@/lib/bd-location';
import { trackingSteps } from '@/lib/order-tracking';

describe('normalizeBdPhone', () => {
  it('accepts local and international Bangladeshi mobile numbers', () => {
    expect(normalizeBdPhone('01712345678')).toBe('01712345678');
    expect(normalizeBdPhone('+880 1712-345678')).toBe('01712345678');
    expect(normalizeBdPhone('8801912345678')).toBe('01912345678');
  });

  it('rejects invalid numbers', () => {
    expect(normalizeBdPhone('01212345678')).toBeNull();
    expect(normalizeBdPhone('0171234567')).toBeNull();
    expect(normalizeBdPhone('not-a-phone')).toBeNull();
  });
});

describe('delivery zone derivation', () => {
  it('derives the zone from the district and never trusts a client value', () => {
    expect(zoneForDistrict('Dhaka')).toBe('INSIDE_DHAKA');
    expect(zoneForDistrict('ঢাকা')).toBe('INSIDE_DHAKA');
    expect(zoneForDistrict('Chattogram')).toBe('OUTSIDE_DHAKA');
    expect(BD_DISTRICTS).toContain('Dhaka');
    expect(BD_DISTRICTS).toContain('Sylhet');
  });
});

describe('trackingSteps', () => {
  it('marks progress for each status', () => {
    expect(trackingSteps('PENDING_CONFIRMATION').find((step) => step.state === 'current')?.label).toBe('Placed');
    expect(trackingSteps('CONFIRMED').find((step) => step.state === 'current')?.label).toBe('Confirmed');
    expect(trackingSteps('PACKED').find((step) => step.state === 'current')?.label).toBe('Packed');
    expect(trackingSteps('SHIPPED').find((step) => step.state === 'current')?.label).toBe('Shipped');
    expect(trackingSteps('OUT_FOR_DELIVERY').find((step) => step.state === 'current')?.label).toBe('Out for delivery');
    expect(trackingSteps('DELIVERED').every((step) => step.state === 'done')).toBe(true);
    expect(trackingSteps('CANCELLED').filter((step) => step.state === 'current')).toHaveLength(0);
  });
});

describe('isValidEmail', () => {
  it('validates optional email formats', () => {
    expect(isValidEmail('buyer@example.com')).toBe(true);
    expect(isValidEmail('buyer@')).toBe(false);
  });
});
