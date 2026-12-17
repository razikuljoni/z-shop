'use client';

import { useClerk } from '@clerk/nextjs';
import { LogOut } from 'lucide-react';

/** Signs out and returns to the storefront so account content is cleared immediately. */
export function SignOutButton() {
  const { signOut } = useClerk();

  return (
    <button
      type="button"
      onClick={() => signOut({ redirectUrl: '/' })}
      className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
    >
      <LogOut size={16} aria-hidden="true" />
      Sign out
    </button>
  );
}
