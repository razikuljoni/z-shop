'use client';

import { useState } from 'react';
import Image from 'next/image';

export function ProductGallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const selected = images[active];

  return (
    <div className="space-y-3">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        {selected ? (
          <Image
            src={selected}
            alt={title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 45vw"
            className="object-contain p-6"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-6xl font-black text-gray-200 dark:text-slate-700">
            {title.charAt(0)}
          </div>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="list" aria-label="Product images">
          {images.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show image ${index + 1}`}
              aria-pressed={active === index}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white dark:bg-slate-900 transition-colors ${
                active === index ? 'border-amber-400' : 'border-gray-200 dark:border-slate-700'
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
