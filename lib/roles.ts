import type { Role } from '../prisma/generated/client';

/** Clerk publicMetadata is untrusted JSON; only the literal "admin" grants ADMIN here. */
export function roleFromPublicMetadata(metadata: unknown): Role {
  if (metadata && typeof metadata === 'object') {
    const value = (metadata as Record<string, unknown>).role;
    if (typeof value === 'string' && value.toLowerCase() === 'admin') return 'ADMIN';
  }
  return 'CUSTOMER';
}

function roleValue(container: unknown): Role | null {
  if (!container || typeof container !== 'object') return null;
  const value = (container as Record<string, unknown>).role;
  if (typeof value !== 'string') return null;
  return value.toLowerCase() === 'admin' ? 'ADMIN' : 'CUSTOMER';
}

/**
 * Read the role from Clerk session token claims. Custom session tokens may
 * expose it at top level or under `metadata`; returns null when the claim was
 * not included so callers can fall back to currentUser().publicMetadata.
 */
export function roleFromSessionClaims(claims: unknown): Role | null {
  if (!claims || typeof claims !== 'object') return null;
  const record = claims as Record<string, unknown>;
  return (
    roleValue(record) ??
    roleValue(record.publicMetadata) ??
    roleValue(record.metadata)
  );
}

export function isAdmin(role: Role | null | undefined): boolean {
  return role === 'ADMIN';
}

/** Server-side guard used by admin actions. Never call this with a client-provided role. */
export function assertAdminRole(role: Role | null | undefined): asserts role is 'ADMIN' {
  if (!isAdmin(role)) throw new Error('Forbidden: admin access required');
}
