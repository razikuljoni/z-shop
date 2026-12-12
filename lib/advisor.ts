import { formatBdt } from './money';
import type { CatalogProduct } from './catalog';

export interface AdvisorRecommendation {
  slug: string;
  title: string;
  brand: string | null;
  price: number;
  compareAtPrice: number | null;
  image: string | null;
  inStock: boolean;
}

export function toRecommendation(product: CatalogProduct): AdvisorRecommendation {
  return {
    slug: product.slug,
    title: product.title,
    brand: product.brand,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    image: product.image,
    inStock: product.inStock,
  };
}

/** Compact catalog context for the LLM prompt. Prices are BDT, stock is live. */
export function buildCatalogContext(products: readonly CatalogProduct[]): string {
  if (products.length === 0) return 'No matching products are currently in the catalog.';
  return products
    .map(
      (p, i) =>
        `${i + 1}. ${p.title} — ${p.brand ?? p.categoryName} — ${formatBdt(p.price)}` +
        `${p.compareAtPrice && p.compareAtPrice > p.price ? ` (was ${formatBdt(p.compareAtPrice)})` : ''}` +
        ` — ${p.inStock ? `${p.stock} in stock` : 'out of stock'}` +
        `${p.reviewCount > 0 ? ` — ${p.rating.toFixed(1)}/5 from ${p.reviewCount} reviews` : ''}`,
    )
    .join('\n');
}

/**
 * Deterministic fallback used without a Gemini key or on API error.
 * Only ever lists real catalog rows passed in — it invents no specs,
 * ratings, or percentages.
 */
export function buildAdvisorFallback(
  query: string,
  products: readonly CatalogProduct[],
  productTitle?: string,
): string {
  if (productTitle) {
    return [
      `I couldn't reach the AI service just now, so here is the verified catalog information for **${productTitle}**:`,
      buildCatalogContext(products),
      '',
      'Open the product link below for full specifications, variants, and stock. For anything else, try rephrasing your question.',
    ].join('\n');
  }
  if (products.length === 0) {
    return `I searched the live catalog for "${query}" and found no matching products. Try different keywords (a brand or product type), or browse the categories from the home page.`;
  }
  return [
    `I couldn't reach the AI service just now, so here are the live catalog matches for "${query}":`,
    buildCatalogContext(products.slice(0, 4)),
    '',
    'Tap a suggestion below to view it. Ask me to compare options or narrow by budget once the AI service is back.',
  ].join('\n');
}
