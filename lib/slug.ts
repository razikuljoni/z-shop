/** URLs and slugs shared by the storefront, seed, and sitemap. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function categoryPath(name: string): string {
  return `/category/${slugify(name)}`;
}

export function productPath(slug: string): string {
  return `/products/${slug}`;
}
