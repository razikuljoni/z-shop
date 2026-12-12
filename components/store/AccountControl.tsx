'use client';

import Link from 'next/link';
import { useAuth } from '@clerk/nextjs';
import { User as UserIcon } from 'lucide-react';

export function AccountControl() {
  const { isSignedIn } = useAuth();

  return (
    <Link
      href={isSignedIn ? '/account' : '/sign-in'}
      className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded border border-transparent hover:border-amber-400 text-left transition-colors"
      aria-label={isSignedIn ? 'Your account' : 'Sign in'}
    >
      <UserIcon size={18} className="text-gray-300" />
      <span className="text-xs font-bold text-white max-w-[80px] truncate">
        {isSignedIn ? 'Account' : 'Sign in'}
      </span>
    </Link>
  );
}
