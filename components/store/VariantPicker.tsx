'use client';

import { useState } from 'react';
import { formatBdt } from '@/lib/money';

interface VariantOption {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
}

export function VariantPicker({
  variants,
  compareAtPrice,
}: {
  variants: VariantOption[];
  compareAtPrice: number | null;
}) {
  const [selectedId, setSelectedId] = useState(variants[0]?.id);
  const selected = variants.find((variant) => variant.id === selectedId) ?? variants[0];

  if (!selected) {
    return <p className="text-sm text-red-600">This product has no purchasable variant.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="text-3xl font-black text-gray-900 dark:text-white">{formatBdt(selected.price)}</span>
        {compareAtPrice && compareAtPrice > selected.price && (
          <span className="text-sm text-gray-400 line-through">{formatBdt(compareAtPrice)}</span>
        )}
      </div>

      {variants.length > 1 && (
        <fieldset>
          <legend className="text-xs font-bold text-gray-700 dark:text-gray-200 mb-2">Choose a variant</legend>
          <div className="flex flex-wrap gap-2">
            {variants.map((variant) => {
              const active = variant.id === selected.id;
              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => setSelectedId(variant.id)}
                  aria-pressed={active}
                  disabled={variant.stock <= 0}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'border-amber-400 bg-amber-50 dark:bg-amber-400/10 text-gray-900 dark:text-white'
                      : 'border-gray-300 dark:border-slate-700 text-gray-700 dark:text-gray-200 hover:border-amber-400'
                  } ${variant.stock <= 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <span className="block font-bold">{variant.name}</span>
                  <span className="block text-[11px] text-gray-500 dark:text-gray-400">
                    {formatBdt(variant.price)} · {variant.stock > 0 ? `${variant.stock} in stock` : 'Out of stock'}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-sm">
        <p className={selected.stock > 0 ? 'font-bold text-emerald-700 dark:text-emerald-400' : 'font-bold text-red-600'}>
          {selected.stock > 0 ? `In stock — ${selected.stock} available` : 'Currently out of stock'}
        </p>
        <p className="text-gray-600 dark:text-gray-300">
          Cash on delivery at launch. Delivery charge is calculated at checkout.
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Ordering is not open yet: cart and checkout are added in the next phases. SKU{' '}
          <span className="font-mono">{selected.sku}</span>
        </p>
      </div>
    </div>
  );
}
