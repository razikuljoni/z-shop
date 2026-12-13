import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, Banknote, ShieldCheck } from 'lucide-react';
import type { CategorySummary } from '@/lib/catalog';
import { ProductCard } from './ProductCard';
import type { CatalogProduct } from '@/lib/catalog';

interface StoreHomeProps {
  categories: CategorySummary[];
  newArrivals: CatalogProduct[];
  wishlistedIds?: ReadonlySet<string>;
}

export function StoreHome({ categories, newArrivals, wishlistedIds }: StoreHomeProps) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6 space-y-10">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 sm:p-10">
        <div className="relative z-10 max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/40 px-3 py-1 text-[11px] font-bold text-amber-300">
            <BadgeCheck size={13} /> One seller · BDT pricing · Cash on delivery
          </span>
          <h1 className="text-3xl sm:text-5xl font-black leading-tight">
            Genuine products.
            <br />
            <span className="text-amber-400">Delivered across Bangladesh.</span>
          </h1>
          <p className="text-sm sm:text-base text-gray-300 max-w-xl">
            Browse electronics, computers, audio, gaming, and home essentials. Prices are shown in BDT and every
            product page reads live from the catalog database.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link
              href="/search"
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 hover:bg-amber-300 transition-colors"
            >
              Browse all products <ArrowRight size={16} />
            </Link>
            {categories[0] && (
              <Link
                href={`/category/${categories[0].slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10 transition-colors"
              >
                Shop {categories[0].name}
              </Link>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div className="flex items-center gap-2 rounded-lg bg-white/5 border border-white/10 px-3 py-2">
            <Banknote size={16} className="text-amber-400 shrink-0" /> Cash on delivery at launch
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-white/5 border border-white/10 px-3 py-2">
            <ShieldCheck size={16} className="text-amber-400 shrink-0" /> Reviews only from verified purchases
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-white/5 border border-white/10 px-3 py-2">
            <BadgeCheck size={16} className="text-amber-400 shrink-0" /> Demo catalog seed, clearly labelled
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-end justify-between">
            <h2 className="text-xl font-black text-gray-900 dark:text-white">Shop by category</h2>
            <Link href="/search" className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline">
              View all
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {categories.slice(0, 8).map((category) => (
              <Link
                key={category.id}
                href={`/category/${category.slug}`}
                className="group relative overflow-hidden rounded-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 hover:border-amber-400 hover:shadow-lg transition-all"
              >
                <div className="relative h-28 bg-gray-50 dark:bg-slate-800">
                  {category.image ? (
                    <Image
                      src={category.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 50vw, 25vw"
                      className="object-contain p-3 group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-3xl font-black text-gray-300 dark:text-slate-600">
                      {category.name.charAt(0)}
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">{category.name}</h3>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400">
                    {category.productCount} {category.productCount === 1 ? 'product' : 'products'}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-end justify-between">
          <h2 className="text-xl font-black text-gray-900 dark:text-white">New arrivals</h2>
          <Link href="/search?sort=newest" className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline">
            See all new
          </Link>
        </div>
        {newArrivals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 dark:border-slate-700 p-10 text-center text-sm text-gray-600 dark:text-gray-300">
            The catalog is empty. Run <code className="font-mono text-xs">pnpm db:seed</code> to load the demo catalog.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} wishlisted={wishlistedIds?.has(product.id) ?? false} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
