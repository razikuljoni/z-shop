import { describe, expect, it } from 'vitest';
import { ASSIGNABLE_ROLES, PERMISSIONS, assertCan, can } from '@/lib/permissions';
import { canDemoteAdmin } from '@/lib/customers';
import { isAllowedImageUrl } from '@/lib/media';

describe('permission matrix', () => {
  it('denies guests and customers every admin permission', () => {
    for (const permission of PERMISSIONS) {
      expect(can(null, permission)).toBe(false);
      expect(can(undefined, permission)).toBe(false);
      expect(can('CUSTOMER', permission)).toBe(false);
    }
  });

  it('grants admins all permissions and rejects forged/unknown roles', () => {
    for (const permission of PERMISSIONS) {
      expect(can('ADMIN', permission)).toBe(true);
    }
    expect(can('OWNER' as never, 'orders:update')).toBe(false);
    expect(() => assertCan('CUSTOMER', 'orders:update')).toThrow('Forbidden');
    expect(() => assertCan('ADMIN', 'orders:update')).not.toThrow();
  });

  it('only allows allowlisted roles', () => {
    expect(ASSIGNABLE_ROLES).toEqual(['CUSTOMER', 'ADMIN']);
  });
});

describe('last admin protection', () => {
  it('blocks demoting the only admin but allows another admin or self-promotion', () => {
    expect(canDemoteAdmin('ADMIN', 'CUSTOMER', 1)).toBe(false);
    expect(canDemoteAdmin('ADMIN', 'CUSTOMER', 2)).toBe(true);
    expect(canDemoteAdmin('CUSTOMER', 'ADMIN', 1)).toBe(true);
    expect(canDemoteAdmin('ADMIN', 'ADMIN', 1)).toBe(true);
  });
});

describe('image URL allowlist', () => {
  it('accepts https URLs only on allowed hosts', () => {
    expect(isAllowedImageUrl('https://images.unsplash.com/photo-1')).toBe(true);
    expect(isAllowedImageUrl('https://picsum.photos/seed/x/600')).toBe(true);
  });

  it('rejects other hosts, http, credentials, localhost, and javascript URLs', () => {
    expect(isAllowedImageUrl('https://evil.example/x.jpg')).toBe(false);
    expect(isAllowedImageUrl('http://images.unsplash.com/x.jpg')).toBe(false);
    expect(isAllowedImageUrl('https://user:pass@images.unsplash.com/x.jpg')).toBe(false);
    expect(isAllowedImageUrl('http://localhost/x.jpg')).toBe(false);
    expect(isAllowedImageUrl('javascript:alert(1)')).toBe(false);
    expect(isAllowedImageUrl('https://127.0.0.1/x.jpg')).toBe(false);
  });
});
