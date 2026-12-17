'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react';

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const touchStart = useRef<number | null>(null);
  const selected = images[active];
  const count = images.length;

  function go(next: number) {
    if (count === 0) return;
    setZoomed(false);
    setActive((next + count) % count);
  }

  return (
    <div className="space-y-3">
      <div
        className="group relative aspect-square w-full overflow-hidden rounded-2xl border border-line bg-card"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStart.current === null || count < 2) return;
          const delta = (event.changedTouches[0]?.clientX ?? 0) - touchStart.current;
          if (Math.abs(delta) > 45) go(delta < 0 ? active + 1 : active - 1);
          touchStart.current = null;
        }}
      >
        {selected ? (
          <button
            type="button"
            onClick={() => setZoomed((value) => !value)}
            aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
            className="absolute inset-0 cursor-zoom-in overflow-hidden"
          >
            <Image
              src={selected}
              alt={title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 42vw"
              className={`object-contain p-4 transition-transform duration-300 sm:p-6 ${
                zoomed ? 'scale-150 cursor-zoom-out' : ''
              }`}
            />
          </button>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-6xl font-black text-line-strong">
            {title.charAt(0)}
          </div>
        )}

        {selected && (
          <span className="pointer-events-none absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-card/90 text-muted shadow-soft">
            <Expand size={16} aria-hidden="true" />
          </span>
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={() => go(active - 1)}
              className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-ink shadow-soft md:hidden"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={() => go(active + 1)}
              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-ink shadow-soft md:hidden"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold tabular-nums text-white md:hidden">
              {active + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="list" aria-label="Product images">
          {images.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              onClick={() => go(index)}
              aria-label={`Show image ${index + 1} of ${count}`}
              aria-current={active === index}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-card transition-colors ${
                active === index ? 'border-primary' : 'border-line hover:border-line-strong'
              }`}
            >
              <Image src={image} alt="" fill sizes="64px" className="object-contain p-1" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
