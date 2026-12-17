'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/account', label: 'Overview' },
  { href: '/account/orders', label: 'Orders' },
  { href: '/account/wishlist', label: 'Wishlist' },
  { href: '/account/addresses', label: 'Addresses' },
  { href: '/account/reviews', label: 'Reviews' },
  { href: '/account/settings', label: 'Settings' },
];

export function AccountNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Account"
      className="flex gap-1 overflow-x-auto border-b border-line pb-px text-sm font-semibold"
    >
      {LINKS.map((link) => {
        const active = link.href === '/account' ? pathname === '/account' : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-11 shrink-0 items-center rounded-t-lg px-3 hover:bg-surface-muted hover:text-primary',
              active ? 'border-b-2 border-primary text-primary' : 'text-body',
            )}
          >
            {link.label}
          </Link>
        );
      })}
      {isAdmin && (
        <Link
          href="/admin"
          className="flex h-11 shrink-0 items-center rounded-t-lg px-3 text-primary hover:bg-primary-soft"
        >
          Admin
        </Link>
      )}
    </nav>
  );
}
