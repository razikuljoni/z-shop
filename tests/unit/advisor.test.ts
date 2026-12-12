import { describe, expect, it } from 'vitest';
import { buildAdvisorFallback, buildCatalogContext, toRecommendation } from '@/lib/advisor';
import type { CatalogProduct } from '@/lib/catalog';

const product = (over: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: 'p1',
  slug: 'soundcore-q30',
  title: 'SoundCore Life Q30',
  brand: 'SoundCore',
  categoryName: 'Audio & Headphones',
  categorySlug: 'audio-and-headphones',
  price: 849900,
  compareAtPrice: 999900,
  image: 'https://picsum.photos/seed/a/400',
  rating: 4.5,
  reviewCount: 12,
  stock: 8,
  inStock: true,
  ...over,
});

describe('buildCatalogContext', () => {
  it('formats prices in BDT with stock', () => {
    const ctx = buildCatalogContext([product()]);
    expect(ctx).toContain('SoundCore Life Q30');
    expect(ctx).toContain('৳8,499.00');
    expect(ctx).toContain('8 in stock');
    expect(ctx).toContain('4.5/5 from 12 reviews');
  });

  it('reports empty and out-of-stock honestly', () => {
    expect(buildCatalogContext([])).toContain('No matching products');
    expect(buildCatalogContext([product({ inStock: false, stock: 0 })])).toContain('out of stock');
  });
});

describe('buildAdvisorFallback', () => {
  it('lists only real passed-in products', () => {
    const text = buildAdvisorFallback('headphones', [product()]);
    expect(text).toContain('SoundCore Life Q30');
    expect(text).not.toContain('AuraPods');
    expect(text).not.toContain('94%');
  });

  it('is honest when nothing matches', () => {
    const text = buildAdvisorFallback('zzzznothing', []);
    expect(text).toContain('found no matching products');
    expect(text).toContain('zzzznothing');
  });

  it('uses product mode for a single product context', () => {
    const text = buildAdvisorFallback('battery?', [product()], 'SoundCore Life Q30');
    expect(text).toContain('verified catalog information');
    expect(text).toContain('SoundCore Life Q30');
  });
});

describe('toRecommendation', () => {
  it('projects only the card fields', () => {
    expect(toRecommendation(product())).toEqual({
      slug: 'soundcore-q30',
      title: 'SoundCore Life Q30',
      brand: 'SoundCore',
      price: 849900,
      compareAtPrice: 999900,
      image: 'https://picsum.photos/seed/a/400',
      inStock: true,
    });
  });
});
