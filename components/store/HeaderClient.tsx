'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Menu, Search, Sparkles, X } from 'lucide-react';
import { AccountMenu, type AccountSnapshot } from './AccountMenu';
import { ThemeToggle } from './ThemeToggle';

export interface HeaderCategory {
  name: string;
  slug: string;
}

export function HeaderClient({
  categories,
  account,
  clerkEnabled,
  cartSlot,
}: {
  categories: HeaderCategory[];
  account: AccountSnapshot | null;
  clerkEnabled: boolean;
  cartSlot: React.ReactNode;
}) {
  const [allOpen, setAllOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!allOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAllOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [allOpen]);

  const topCategories = categories.slice(0, 6);

  return (
    <header className="sticky top-0 z-40 select-none bg-header text-white shadow-soft">
      <div className="border-b border-white/10 text-xs text-white/80">
        <div className="container-page flex h-8 items-center justify-between gap-3">
          <p>Cash on delivery nationwide</p>
          <div className="flex items-center gap-4">
            <Link href="/help" className="hover:text-white">
              Help
            </Link>
            <Link href="/track" className="hover:text-white">
              Track order
            </Link>
            <span className="hidden sm:inline" aria-label="Language: English and Bangla">
              EN | বাংলা
            </span>
          </div>
        </div>
      </div>

      <div className="container-page flex h-16 items-center gap-2 sm:gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-1 rounded-lg text-2xl font-black tracking-tight" aria-label="Z Shop home">
          <span className="text-white">Z</span>
          <span className="text-marigold">SHOP</span>
        </Link>

        <form action="/search" method="get" role="search" className="hidden min-w-0 flex-1 md:flex">
          <label htmlFor="site-search" className="sr-only">
            Search products
          </label>
          <div className="flex h-12 w-full items-center overflow-hidden rounded-xl bg-card focus-within:ring-2 focus-within:ring-marigold">
            <input
              id="site-search"
              name="q"
              type="search"
              placeholder="Search products, brands, and categories"
              className="h-full min-w-0 flex-1 bg-transparent px-4 text-sm text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-full w-12 items-center justify-center bg-marigold text-ink hover:brightness-95"
              aria-label="Search"
            >
              <Search size={20} aria-hidden="true" />
            </button>
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link
            href="/account/orders"
            className="hidden h-11 items-center rounded-xl px-3 text-sm font-semibold text-white/90 hover:bg-white/10 hover:text-white lg:flex"
          >
            Orders
          </Link>
          <AccountMenu account={account} clerkEnabled={clerkEnabled} />
          <ThemeToggle />
          <div className="flex items-center gap-0.5">{cartSlot}</div>
        </div>
      </div>

      {/* Mobile second row: search */}
      <div className="container-page pb-3 md:hidden">
        <form action="/search" method="get" role="search">
          <label htmlFor="site-search-mobile" className="sr-only">
            Search products
          </label>
          <div className="flex h-11 items-center overflow-hidden rounded-xl bg-card focus-within:ring-2 focus-within:ring-marigold">
            <input
              id="site-search-mobile"
              name="q"
              type="search"
              placeholder="Search products"
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-base text-ink placeholder:text-muted focus:outline-none"
            />
            <button
              type="submit"
              className="flex h-full w-11 items-center justify-center bg-marigold text-ink"
              aria-label="Search"
            >
              <Search size={18} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>

      {/* Category strip */}
      <nav aria-label="Categories" className="hidden border-t border-white/10 md:block">
        <div className="container-page flex h-11 items-center gap-1 overflow-x-auto text-[13px] font-medium">
          <button
            type="button"
            onClick={() => setAllOpen(true)}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-marigold hover:bg-white/10"
            aria-haspopup="dialog"
          >
            <Menu size={16} aria-hidden="true" /> All categories
          </button>
          {topCategories.map((category) => (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className="flex h-9 shrink-0 items-center rounded-lg px-2.5 text-white/85 hover:bg-white/10 hover:text-white"
            >
              {category.name}
            </Link>
          ))}
          <Link href="/search?offers=1" className="flex h-9 shrink-0 items-center rounded-lg px-2.5 text-marigold hover:bg-white/10">
            Offers
          </Link>
          <Link href="/search?sort=newest" className="flex h-9 shrink-0 items-center rounded-lg px-2.5 text-white/85 hover:bg-white/10">
            New
          </Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('zshop:open-advisor'))}
            className="ml-auto flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-white/90 hover:bg-white/10"
          >
            <Sparkles size={15} className="text-marigold" aria-hidden="true" /> Z-Genie AI
          </button>
        </div>
      </nav>

      {allOpen && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="All categories"
        >
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Close categories"
            onClick={() => setAllOpen(false)}
          />
          <div
            ref={drawerRef}
            className="relative flex h-full w-[min(320px,85vw)] flex-col bg-card text-ink shadow-lift"
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <h2 className="text-base font-bold">All categories</h2>
              <button
                type="button"
                onClick={() => setAllOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-surface-muted"
                aria-label="Close categories"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto p-2">
              <li>
                <Link
                  href="/search"
                  className="flex h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-surface-muted"
                  onClick={() => setAllOpen(false)}
                >
                  All products
                </Link>
              </li>
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/category/${category.slug}`}
                    className="flex h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-surface-muted"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
              <li className="mt-1 border-t border-line pt-1">
                <Link href="/search?offers=1" onClick={() => setAllOpen(false)} className="flex h-11 items-center rounded-lg px-3 text-sm font-semibold text-berry hover:bg-surface-muted">
                  Offers
                </Link>
                <Link href="/search?sort=newest" onClick={() => setAllOpen(false)} className="flex h-11 items-center rounded-lg px-3 text-sm font-semibold hover:bg-surface-muted">
                  New arrivals
                </Link>
              </li>
            </ul>
          </div>
        </div>
      )}
    </header>
  );
}
