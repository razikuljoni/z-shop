import { describe, expect, it } from 'vitest';
import { assertAdminRole, isAdmin, roleFromPublicMetadata } from '@/lib/roles';

describe('roleFromPublicMetadata', () => {
  it('only grants ADMIN for the literal admin role', () => {
    expect(roleFromPublicMetadata({ role: 'admin' })).toBe('ADMIN');
    expect(roleFromPublicMetadata({ role: 'ADMIN' })).toBe('ADMIN');
    expect(roleFromPublicMetadata({ role: 'customer' })).toBe('CUSTOMER');
    expect(roleFromPublicMetadata({ role: 'ADMIN ' })).toBe('CUSTOMER');
    expect(roleFromPublicMetadata({ role: true })).toBe('CUSTOMER');
    expect(roleFromPublicMetadata(null)).toBe('CUSTOMER');
    expect(roleFromPublicMetadata('admin')).toBe('CUSTOMER');
  });
});

describe('admin guard', () => {
  it('rejects customer and missing roles server-side', () => {
    expect(() => assertAdminRole('CUSTOMER')).toThrow('Forbidden');
    expect(() => assertAdminRole(null)).toThrow('Forbidden');
    expect(() => assertAdminRole(undefined)).toThrow('Forbidden');
  });

  it('accepts ADMIN', () => {
    expect(isAdmin('ADMIN')).toBe(true);
    expect(() => assertAdminRole('ADMIN')).not.toThrow();
  });
});
