import type { Role } from '../prisma/generated/client';

/**
 * Central permission map. Every admin page, route handler, and server action
 * checks one of these through `requirePermission()` — never `role === 'ADMIN'`.
 */
export const PERMISSIONS = [
  'dashboard:view',
  'orders:view',
  'orders:update',
  'orders:cancel',
  'orders:note',
  'orders:invoice',
  'products:view',
  'products:manage',
  'categories:manage',
  'coupons:manage',
  'reviews:moderate',
  'customers:view',
  'customers:manage',
  'roles:manage',
  'returns:manage',
  'settings:manage',
  'media:manage',
  'audit:view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** Roles are a closed allowlist. Guest is not a role. */
export const ASSIGNABLE_ROLES: readonly Role[] = ['CUSTOMER', 'ADMIN'];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  CUSTOMER: [],
  ADMIN: PERMISSIONS,
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  const granted = ROLE_PERMISSIONS[role];
  return Boolean(granted?.includes(permission));
}

export function assertCan(role: Role | null | undefined, permission: Permission): void {
  if (!can(role, permission)) throw new Error(`Forbidden: missing ${permission}`);
}
