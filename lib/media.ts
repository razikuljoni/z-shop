const DEFAULT_ALLOWED_HOSTS = ['picsum.photos', 'images.unsplash.com'];

/** Hosts allowed for product/category/media image URLs. Extend via env, never user input. */
export function allowedImageHosts(): string[] {
  const extra = (process.env.MEDIA_ALLOWED_HOSTS ?? '')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ALLOWED_HOSTS, ...extra]));
}

export function isAllowedImageUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 2000) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost')) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) return false;
  return allowedImageHosts().includes(host);
}

/** Validate a list of image URLs from admin forms; returns null on the first bad entry. */
export function validImageUrls(urls: string[]): string[] | null {
  if (urls.length > 20) return null;
  const cleaned: string[] = [];
  for (const raw of urls) {
    const url = raw.trim();
    if (!isAllowedImageUrl(url)) return null;
    cleaned.push(url);
  }
  return cleaned;
}
