import { clerkClient } from '@clerk/nextjs/server';
import { prisma } from './prisma';
import { ASSIGNABLE_ROLES } from './permissions';
import type { Role } from '../prisma/generated/client';

export type RoleChangeResult =
  | { ok: true; role: Role }
  | { ok: false; reason: 'not-found' | 'invalid-role' | 'last-admin' | 'no-clerk-account' };

/** Never allow the final admin to be demoted. Pure for tests. */
export function canDemoteAdmin(targetRole: Role, nextRole: Role, adminCount: number): boolean {
  if (targetRole !== 'ADMIN' || nextRole === 'ADMIN') return true;
  return adminCount > 1;
}

/**
 * Admin role assignment. Roles are allowlisted, Clerk publicMetadata is the
 * source of truth (mirrored to User.role), and the last admin cannot be demoted.
 */
export async function changeCustomerRole(customerId: string, nextRoleRaw: unknown): Promise<RoleChangeResult> {
  if (typeof nextRoleRaw !== 'string' || !ASSIGNABLE_ROLES.includes(nextRoleRaw as Role)) {
    return { ok: false, reason: 'invalid-role' };
  }
  const nextRole = nextRoleRaw as Role;
  const target = await prisma.user.findUnique({
    where: { id: customerId },
    select: { id: true, clerkId: true, role: true },
  });
  if (!target) return { ok: false, reason: 'not-found' };
  if (target.role === nextRole) return { ok: true, role: nextRole };

  if (target.role === 'ADMIN') {
    const adminCount = await prisma.user.count({ where: { role: 'ADMIN' } });
    if (!canDemoteAdmin(target.role, nextRole, adminCount)) return { ok: false, reason: 'last-admin' };
  }
  if (!target.clerkId) return { ok: false, reason: 'no-clerk-account' };

  const client = await clerkClient();
  const clerkUser = await client.users.getUser(target.clerkId);
  await client.users.updateUserMetadata(target.clerkId, {
    publicMetadata: {
      ...clerkUser.publicMetadata,
      role: nextRole === 'ADMIN' ? 'admin' : 'customer',
    },
  });
  await prisma.user.update({ where: { id: target.id }, data: { role: nextRole } });
  return { ok: true, role: nextRole };
}
