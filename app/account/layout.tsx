import type { ReactNode } from 'react';
import Link from 'next/link';
import { requireAccountUser } from '@/lib/auth';
import { SignOutButton } from '@/components/store/SignOutButton';

export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '/account', label: 'Overview' },
  { href: '/account/orders', label: 'Orders' },
  { href: '/account/wishlist', label: 'Wishlist' },
  { href: '/account/addresses', label: 'Addresses' },
];

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await requireAccountUser();

  return (
    <div className="container-checkout py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-[32px]">Your account</h1>
          <p className="mt-1 text-sm text-muted">
            {user.name ?? 'Customer'} · {user.email}
          </p>
        </div>
        <SignOutButton />
      </div>

      <nav
        aria-label="Account"
        className="mt-5 flex gap-1 overflow-x-auto border-b border-line pb-px text-sm font-semibold"
      >
        {LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex h-11 shrink-0 items-center rounded-t-lg px-3 text-body hover:bg-surface-muted hover:text-primary"
          >
            {link.label}
          </Link>
        ))}
        {user.role === 'ADMIN' && (
          <Link
            href="/admin"
            className="flex h-11 shrink-0 items-center rounded-t-lg px-3 text-primary hover:bg-primary-soft"
          >
            Admin
          </Link>
        )}
      </nav>

      <div className="mt-6">{children}</div>
    </div>
  );
}
