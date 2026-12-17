'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, Home, LayoutGrid, ShoppingCart, Tag, User as UserIcon } from 'lucide-react';

const HIDDEN_PREFIXES = ['/products', '/cart', '/checkout', '/admin'];

export function MobileBottomNavClient({
  cartCount,
  wishlistCount,
  signedIn,
}: {
  cartCount: number;
  wishlistCount: number;
  signedIn: boolean;
}) {
  const pathname = usePathname();
  if (HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return null;
  }

  const items = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/search', label: 'Categories', icon: LayoutGrid },
    { href: '/search?offers=1', label: 'Offers', icon: Tag },
    { href: '/cart', label: 'Cart', icon: ShoppingCart, count: cartCount },
    {
      href: signedIn ? '/account' : '/sign-in?redirect_url=%2Faccount',
      label: 'Account',
      icon: UserIcon,
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href.split('?')[0]) && item.href !== '/search?offers=1';
          const Icon = item.icon;
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? 'text-primary' : 'text-muted'
                }`}
                aria-current={active ? 'page' : undefined}
                aria-label={item.count ? `${item.label}, ${item.count} items` : item.label}
              >
                <span className="relative">
                  <Icon size={21} aria-hidden="true" />
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex min-w-[16px] items-center justify-center rounded-full bg-berry px-1 text-[10px] font-semibold leading-4 text-white">
                      {item.count}
                    </span>
                  )}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      {/* Wishlist stays reachable from the account menu; count prop reserved for future badge placement. */}
      <span className="sr-only">{wishlistCount} wishlist items</span>
    </nav>
  );
}
