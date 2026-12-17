'use client';

import dynamic from 'next/dynamic';

// Clerk mounts its profile UI on the client only; rendering it during the first
// post-auth server pass is what crashed /account on first load.
const UserProfile = dynamic(() => import('@clerk/nextjs').then((mod) => mod.UserProfile), {
  ssr: false,
  loading: () => (
    <div className="h-64 animate-pulse rounded-xl border border-line bg-surface-muted" aria-hidden="true" />
  ),
});

export function ClerkProfile() {
  return <UserProfile routing="hash" />;
}
