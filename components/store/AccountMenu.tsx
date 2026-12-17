'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';
import {
  ChevronDown,
  Heart,
  LogOut,
  MapPin,
  Package,
  Settings,
  Shield,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export interface AccountSnapshot {
  name: string | null;
  email: string;
  imageUrl: string | null;
  isAdmin: boolean;
}

const MENU_LINK = 'flex h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-body hover:bg-surface-muted';

export function AccountMenu({
  account,
  clerkEnabled,
}: {
  account: AccountSnapshot | null;
  clerkEnabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent | TouchEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('touchstart', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('touchstart', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const signInHref = `/sign-in?redirect_url=${encodeURIComponent(pathname || '/')}`;
  const registerHref = `/sign-up?redirect_url=${encodeURIComponent(pathname || '/')}`;

  if (!clerkEnabled) {
    return (
      <Link href="/sign-in" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
        <UserIcon size={16} aria-hidden="true" />
        Sign in
      </Link>
    );
  }

  if (!account) {
    return (
      <div className="flex items-center gap-2">
        <Link
          href={signInHref}
          className="flex h-11 items-center rounded-xl px-3 text-sm font-semibold text-white/90 hover:bg-white/10 hover:text-white"
        >
          Sign in
        </Link>
        <Link
          href={registerHref}
          className="hidden h-11 items-center rounded-xl border border-white/40 px-3 text-sm font-semibold text-white hover:bg-white/10 sm:inline-flex"
        >
          Register
        </Link>
      </div>
    );
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex h-11 items-center gap-1.5 rounded-xl px-1.5 text-white hover:bg-white/10"
      >
        {account.imageUrl ? (
          <Image
            src={account.imageUrl}
            alt=""
            width={32}
            height={32}
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
            {(account.name ?? account.email).charAt(0).toUpperCase()}
          </span>
        )}
        <span className="hidden max-w-[90px] truncate text-sm font-semibold lg:inline">
          {account.name?.split(' ')[0] ?? 'Account'}
        </span>
        <ChevronDown size={14} className="hidden lg:inline" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-64 overflow-hidden rounded-2xl border border-line bg-card p-2 text-ink shadow-lift"
        >
          <div className="flex items-center gap-3 border-b border-line px-3 pb-3 pt-2">
            {account.imageUrl ? (
              <Image
                src={account.imageUrl}
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-base font-bold text-primary">
                {(account.name ?? account.email).charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{account.name ?? 'Customer'}</p>
              <p className="truncate text-xs text-muted">{account.email}</p>
            </div>
          </div>

          <div className="py-1">
            <Link role="menuitem" href="/account/orders" className={MENU_LINK} onClick={() => setOpen(false)}>
              <Package size={17} aria-hidden="true" /> My Orders
            </Link>
            <Link role="menuitem" href="/account/wishlist" className={MENU_LINK} onClick={() => setOpen(false)}>
              <Heart size={17} aria-hidden="true" /> Wishlist
            </Link>
            <Link role="menuitem" href="/account/addresses" className={MENU_LINK} onClick={() => setOpen(false)}>
              <MapPin size={17} aria-hidden="true" /> Addresses
            </Link>
            <Link role="menuitem" href="/track" className={MENU_LINK} onClick={() => setOpen(false)}>
              <Truck size={17} aria-hidden="true" /> Track Order
            </Link>
            {account.isAdmin && (
              <Link role="menuitem" href="/admin" className={MENU_LINK} onClick={() => setOpen(false)}>
                <Shield size={17} aria-hidden="true" /> Admin
              </Link>
            )}
            <Link role="menuitem" href="/account" className={MENU_LINK} onClick={() => setOpen(false)}>
              <Settings size={17} aria-hidden="true" /> Manage account
            </Link>
          </div>

          <div className="border-t border-line pt-1">
            <SignOutMenuItem />
          </div>
        </div>
      )}
    </div>
  );
}

function SignOutMenuItem() {
  const { signOut } = useClerk();
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => signOut({ redirectUrl: '/' })}
      className="flex h-11 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-danger hover:bg-danger-soft"
    >
      <LogOut size={17} aria-hidden="true" /> Sign out
    </button>
  );
}
