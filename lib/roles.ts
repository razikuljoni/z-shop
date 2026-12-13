import type { Role } from '../prisma/generated/client';

/** Clerk publicMetadata is untrusted JSON; only the literal "admin" grants ADMIN here. */
export function roleFromPublicMetadata(metadata: unknown): Role {
  if (metadata && typeof metadata === 'object') {
    const value = (metadata as Record<string, unknown>).role;
    if (typeof value === 'string' && value.toLowerCase() === 'admin') return 'ADMIN';
  }
  return 'CUSTOMER';
}

export function isAdmin(role: Role | null | undefined): boolean {
  return role === 'ADMIN';
}

/** Server-side guard used by admin actions. Never call this with a client-provided role. */
export function assertAdminRole(role: Role | null | undefined): asserts role is 'ADMIN' {
  if (!isAdmin(role)) throw new Error('Forbidden: admin access required');
}
