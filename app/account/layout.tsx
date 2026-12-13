import type { ReactNode } from 'react';
import Link from 'next/link';
import { SignOutButton } from '@clerk/nextjs';
import { requireAccountUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '/account', label: 'Profile' },
  { href: '/account/addresses', label: 'Addresses' },
  { href: '/account/orders', label: 'Orders' },
  { href: '/account/wishlist', label: 'Wishlist' },
];

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await requireAccountUser();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Your account</h1>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            {user.name ?? 'Customer'} · {user.email}
          </p>
        </div>
        <SignOutButton>
          <button
            type="button"
            className="rounded-lg border border-gray-300 dark:border-slate-700 px-3 py-1.5 text-sm font-semibold hover:border-amber-400"
          >
            Sign out
          </button>
        </SignOutButton>
      </div>

      <nav
        aria-label="Account"
        className="mt-5 flex flex-wrap gap-2 border-b border-gray-200 dark:border-slate-800 pb-3 text-sm font-semibold"
      >
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="rounded-lg px-3 py-1.5 hover:bg-white dark:hover:bg-slate-800"
          >
            {link.label}
          </Link>
        ))}
        {user.role === 'ADMIN' && (
          <Link
            href="/admin"
            className="rounded-lg px-3 py-1.5 text-amber-700 dark:text-amber-400 hover:bg-white dark:hover:bg-slate-800"
          >
            Admin
          </Link>
        )}
      </nav>

      <div className="mt-6">{children}</div>
    </div>
  );
}
