'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Search } from 'lucide-react';

interface ProductSuggestion {
  slug: string;
  title: string;
  brand: string | null;
  categoryName: string;
}

interface CategorySuggestion {
  slug: string;
  name: string;
}

type Option =
  | { kind: 'product'; label: string; sub: string; href: string }
  | { kind: 'category'; label: string; sub: string; href: string };

export function SearchBox({
  id,
  mobile = false,
  placeholder = 'Search products, brands, and categories',
}: {
  id: string;
  mobile?: boolean;
  placeholder?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [value, setValue] = useState('');
  const [options, setOptions] = useState<Option[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const requestId = useRef(0);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) return;
    const current = ++requestId.current;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`);
        if (!res.ok || current !== requestId.current) return;
        const data = (await res.json()) as {
          products: ProductSuggestion[];
          categories: CategorySuggestion[];
        };
        const next: Option[] = [
          ...data.products.map((product) => ({
            kind: 'product' as const,
            label: product.title,
            sub: [product.brand, product.categoryName].filter(Boolean).join(' · '),
            href: `/products/${product.slug}`,
          })),
          ...data.categories.map((category) => ({
            kind: 'category' as const,
            label: category.name,
            sub: 'Category',
            href: `/category/${category.slug}`,
          })),
        ];
        if (current === requestId.current) {
          setOptions(next);
          setActive(-1);
          setOpen(true);
        }
      } catch {
        // Suggestions are an enhancement; submit still works.
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [value]);

  const visible = value.trim().length >= 2 ? options : [];

  function go(href: string) {
    setOpen(false);
    setValue('');
    setOptions([]);
    router.push(href);
  }

  return (
    <div className="relative w-full">
      <form action="/search" method="get" role="search">
        <label htmlFor={id} className="sr-only">
          Search products
        </label>
        <div
          className={`flex w-full items-center overflow-hidden rounded-xl bg-card focus-within:ring-2 focus-within:ring-marigold ${
            mobile ? 'h-11' : 'h-12'
          }`}
        >
          <input
            id={id}
            name="q"
            type="search"
            role="combobox"
            aria-expanded={open && visible.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault();
                if (visible.length > 0) setActive((index) => (index + 1) % visible.length);
                setOpen(true);
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                if (visible.length > 0) setActive((index) => (index <= 0 ? visible.length - 1 : index - 1));
              } else if (event.key === 'Enter' && active >= 0 && visible[active]) {
                event.preventDefault();
                go(visible[active].href);
              } else if (event.key === 'Escape') {
                setOpen(false);
                setActive(-1);
              }
            }}
            placeholder={placeholder}
            className={`h-full min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted focus:outline-none ${
              mobile ? 'px-3 text-base' : 'px-4 text-sm'
            }`}
          />
          <button
            type="submit"
            className={`flex h-full items-center justify-center bg-marigold text-ink hover:brightness-95 ${
              mobile ? 'w-11' : 'w-12'
            }`}
            aria-label="Search"
          >
            {loading ? (
              <Loader2 size={mobile ? 18 : 20} className="animate-spin" aria-hidden="true" />
            ) : (
              <Search size={mobile ? 18 : 20} aria-hidden="true" />
            )}
          </button>
        </div>
      </form>

      {open && visible.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Search suggestions"
          className="absolute inset-x-0 top-[calc(100%+6px)] z-50 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-card p-1.5 text-ink shadow-lift"
        >
          {visible.map((option, index) => (
            <li
              key={`${option.kind}-${option.href}`}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => {
                event.preventDefault();
                go(option.href);
              }}
              onMouseEnter={() => setActive(index)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${
                index === active ? 'bg-primary-soft text-primary' : 'text-ink hover:bg-surface-muted'
              }`}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{option.label}</span>
                {option.sub && <span className="block truncate text-xs text-muted">{option.sub}</span>}
              </span>
              <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted">
                {option.kind === 'category' ? 'Category' : 'Product'}
              </span>
            </li>
          ))}
          <li className="border-t border-line px-3 py-2 text-xs text-muted">
            Press Enter on a suggestion, or submit to see all results.
          </li>
        </ul>
      )}
    </div>
  );
}
