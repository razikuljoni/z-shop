'use client';

import React from 'react';
import Link from 'next/link';
import { Search, ShoppingCart, User as UserIcon, Sparkles, Sun, Moon, Menu } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { AccountControl } from './AccountControl';

const NAV_CATEGORIES = [
  { label: 'Electronics', slug: 'electronics' },
  { label: 'Computers & Tech', slug: 'computers-and-tech' },
  { label: 'Audio & Headphones', slug: 'audio-and-headphones' },
  { label: 'Gaming & VR', slug: 'gaming-and-vr' },
  { label: 'Home & Kitchen', slug: 'home-and-kitchen' },
];

export function StoreHeader() {
  const { theme, toggleTheme, cartCount, setIsCartOpen, setIsAdvisorOpen } = useApp();
  const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  return (
    <header className="sticky top-0 z-40 w-full shadow-md select-none">
      <div className="bg-[#131921] text-white px-3 sm:px-6 py-2.5 flex items-center gap-2 sm:gap-4">
        <Link
          href="/"
          className="flex items-center gap-1.5 px-2 py-1 rounded border border-transparent hover:border-amber-400 transition-colors shrink-0"
          aria-label="Z Shop home"
        >
          <span className="flex items-center font-black tracking-tight text-xl sm:text-2xl">
            <span className="text-white">Z</span>
            <span className="text-amber-400 ml-0.5">SHOP</span>
          </span>
        </Link>

        <form action="/search" method="get" role="search" className="flex-1 flex min-w-0">
          <label htmlFor="site-search" className="sr-only">
            Search products
          </label>
          <input
            id="site-search"
            name="q"
            type="search"
            placeholder="Search products, brands, and categories"
            className="w-full min-w-0 bg-white text-gray-900 text-sm rounded-l-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <button
            type="submit"
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 px-3.5 rounded-r-lg transition-colors"
            aria-label="Search"
          >
            <Search size={18} />
          </button>
        </form>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            onClick={toggleTheme}
            className="p-2 rounded border border-transparent hover:border-amber-400 text-gray-300 hover:text-amber-400 transition-colors"
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} />}
          </button>

          {clerkEnabled ? (
            <AccountControl />
          ) : (
            <Link
              href="/sign-in"
              className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded border border-transparent hover:border-amber-400 text-left transition-colors"
              aria-label="Sign in"
            >
              <UserIcon size={18} className="text-gray-300" />
              <span className="text-xs font-bold text-white">Sign in</span>
            </Link>
          )}

          <button
            onClick={() => setIsCartOpen(true)}
            className="flex items-center gap-1 px-2 py-1.5 rounded border border-transparent hover:border-amber-400 transition-colors"
            aria-label="Open shopping cart"
          >
            <span className="relative">
              <ShoppingCart size={23} className="text-white" />
              <span className="absolute -top-1.5 -right-2 bg-amber-400 text-slate-950 font-black text-xs px-1.5 rounded-full min-w-[18px] text-center">
                {cartCount}
              </span>
            </span>
            <span className="hidden sm:inline font-bold text-sm text-white">Cart</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Departments"
        className="bg-[#232f3e] text-white px-3 sm:px-6 py-1.5 flex items-center justify-between gap-4 text-xs font-semibold overflow-x-auto whitespace-nowrap"
      >
        <div className="flex items-center gap-1">
          <Link
            href="/search"
            className="flex items-center gap-1 px-2 py-1 rounded hover:bg-slate-700 text-amber-400 font-bold transition-colors"
          >
            <Menu size={16} />
            <span>All departments</span>
          </Link>
          {NAV_CATEGORIES.map((category) => (
            <Link
              key={category.slug}
              href={`/category/${category.slug}`}
              className="px-2 py-1 rounded hover:bg-slate-700 text-gray-200 transition-colors"
            >
              {category.label}
            </Link>
          ))}
        </div>

        <button
          onClick={() => setIsAdvisorOpen(true)}
          className="flex items-center gap-1 px-2.5 py-1 rounded bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold transition-colors shrink-0"
        >
          <Sparkles size={14} className="text-yellow-300" />
          <span>Z-Genie AI</span>
        </button>
      </nav>
    </header>
  );
}
