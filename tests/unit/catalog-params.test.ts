import { describe, expect, it } from 'vitest';
import { catalogHref, parseCatalogQuery } from '@/lib/catalog-params';

describe('parseCatalogQuery', () => {
  it('defaults to a clean first page', () => {
    expect(parseCatalogQuery({})).toEqual({
      q: '',
      category: undefined,
      brand: undefined,
      offers: false,
      minPrice: undefined,
      maxPrice: undefined,
      minRating: undefined,
      inStock: false,
      sort: 'relevance',
      page: 1,
    });
  });

  it('converts taka filters to paisa and orders min/max', () => {
    const query = parseCatalogQuery({ minPrice: '900', maxPrice: '100', rating: '4', stock: '1' });
    expect(query.minPrice).toBe(10000);
    expect(query.maxPrice).toBe(90000);
    expect(query.minRating).toBe(4);
    expect(query.inStock).toBe(true);
  });

  it('rejects bad values instead of throwing', () => {
    const query = parseCatalogQuery({ minPrice: 'abc', rating: '9', sort: 'cheapest', page: '0' });
    expect(query.minPrice).toBeUndefined();
    expect(query.minRating).toBeUndefined();
    expect(query.sort).toBe('relevance');
    expect(query.page).toBe(1);
  });

  it('parses brand and offer filters into the query and URL', () => {
    const query = parseCatalogQuery({ brand: '  Aura  ', offers: '1' });
    expect(query.brand).toBe('Aura');
    expect(query.offers).toBe(true);
    const href = catalogHref('/search', query);
    expect(href).toContain('brand=Aura');
    expect(href).toContain('offers=1');
  });

  it('caps the query and keeps a fixed category', () => {
    const query = parseCatalogQuery({ q: 'x'.repeat(200) }, { category: 'audio' });
    expect(query.q).toHaveLength(100);
    expect(query.category).toBe('audio');
  });
});

describe('catalogHref', () => {
  it('omits defaults and keeps category in the path', () => {
    const query = parseCatalogQuery({ q: 'drone' }, { category: 'electronics' });
    expect(catalogHref('/category/electronics', query)).toBe('/category/electronics?q=drone');
  });

  it('writes filters and resets the page when overridden', () => {
    const query = parseCatalogQuery({ page: '3', minPrice: '100', stock: '1' }, { category: 'audio' });
    const href = catalogHref('/category/audio', query, { page: 1, sort: 'price-asc' });
    expect(href).toContain('minPrice=100');
    expect(href).toContain('stock=1');
    expect(href).toContain('sort=price-asc');
    expect(href).not.toContain('page=3');
  });
});
