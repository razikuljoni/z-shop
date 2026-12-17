import type { Metadata } from 'next';
import { siteUrl } from './site';

export const STATIC_PAGE_UPDATED = '17 December 2026';

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
};

/** Canonical + OpenGraph + Twitter metadata for a public page. */
export function pageMetadata({ title, description, path, noIndex = false }: PageMetaInput): Metadata {
  const image = '/opengraph-image';
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: 'website',
      siteName: 'Z Shop',
      locale: 'en_BD',
      images: [{ url: image, width: 1200, height: 630, alt: 'Z Shop — everyday essentials in Bangladesh' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

export function organizationJsonLd(settings: { storeName: string; supportPhone: string; supportEmail: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: settings.storeName || 'Z Shop',
    url: siteUrl(),
    logo: `${siteUrl()}/icon.svg`,
    ...(settings.supportPhone ? { telephone: settings.supportPhone } : {}),
    ...(settings.supportEmail ? { email: settings.supportEmail } : {}),
  };
}
