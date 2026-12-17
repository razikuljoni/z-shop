import { cache } from 'react';
import { cookies } from 'next/headers';
import { auth, currentUser } from '@clerk/nextjs/server';
import { redirect } from 'next/navigation';
import { prisma } from './prisma';
import { clerkConfigured } from './clerk-config';
import { assertAdminRole, roleFromPublicMetadata } from './roles';
import type { Role } from '../prisma/generated/client';
import { mergeGuestCartIntoUser } from './cart';

export interface CurrentUser {
  id: string;
  clerkId: string | null;
  email: string;
  name: string | null;
  imageUrl: string | null;
  phone: string | null;
  notifyOrderUpdates: boolean;
  role: Role;
}

/**
 * Resolve the signed-in Clerk user and mirror it into the Neon User row.
 * Role comes from Clerk publicMetadata.role, refreshed on every call; clients
 * never supply it. React cache dedupes layout/page calls within one request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  if (!clerkConfigured()) return null;

  const { userId } = await auth();
  if (!userId) return null;

  const clerkUser = await currentUser();
  if (!clerkUser) return null;

  const primary =
    clerkUser.emailAddresses.find((address) => address.id === clerkUser.primaryEmailAddressId) ??
    clerkUser.emailAddresses[0];
  const email = primary?.emailAddress;
  if (!email) return null;

  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
    clerkUser.username ||
    null;
  const role = roleFromPublicMetadata(clerkUser.publicMetadata);

  const mirrored = await prisma.user.upsert({
    where: { clerkId: userId },
    update: { email, name, imageUrl: clerkUser.imageUrl, role },
    create: { clerkId: userId, email, name, imageUrl: clerkUser.imageUrl, role },
    select: { id: true, clerkId: true, email: true, name: true, imageUrl: true, phone: true, notifyOrderUpdates: true, role: true },
  });

  // Fold any anonymous cart into the signed-in cart exactly once.
  const guestToken = (await cookies()).get('zshop_guest')?.value;
  if (guestToken && /^[A-Za-z0-9_-]{16,64}$/.test(guestToken)) {
    await mergeGuestCartIntoUser(mirrored.id, guestToken);
  }

  return mirrored;
});

/** For account pages: signed-out visitors go to sign-in and return afterwards. */
export async function requireAccountUser(returnTo = '/account'): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  return user;
}

/** For admin server actions: throws so the mutation never runs. */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  assertAdminRole(user?.role);
  return user;
}
