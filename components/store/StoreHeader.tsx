import React from 'react';
import { getCategories } from '@/lib/catalog';
import { getCurrentUser } from '@/lib/auth';
import { HeaderClient } from './HeaderClient';

/**
 * Header shell. Account state and categories are resolved on the server so the
 * first paint already reflects the session (no sign-in → account flicker).
 */
export async function StoreHeader({ cartSlot }: { cartSlot: React.ReactNode }) {
  const [categories, user] = await Promise.all([
    getCategories().catch(() => []),
    getCurrentUser().catch(() => null),
  ]);

  const account = user
    ? { name: user.name, email: user.email, imageUrl: user.imageUrl, isAdmin: user.role === 'ADMIN' }
    : null;
  const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  return (
    <HeaderClient
      categories={categories.map((category) => ({ name: category.name, slug: category.slug }))}
      account={account}
      clerkEnabled={clerkEnabled}
      cartSlot={cartSlot}
    />
  );
}
