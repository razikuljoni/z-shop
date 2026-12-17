import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { Toaster } from 'sonner';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import './globals.css';
import { StoreHeader } from '@/components/store/StoreHeader';
import { StoreFooter } from '@/components/store/StoreFooter';
import { CartLink } from '@/components/store/CartLink';
import { WishlistLink } from '@/components/store/WishlistLink';
import { MobileBottomNav } from '@/components/store/MobileBottomNavServer';
import { AIAdvisorDrawer } from '@/components/AIAdvisorDrawer';
import { AnalyticsConsent } from '@/components/store/AnalyticsConsent';
import { MiniCartDrawer } from '@/components/store/MiniCartDrawer';
import { clerkConfigured } from '@/lib/clerk-config';
import { siteUrl } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: 'Z Shop | Electronics, Audio & Home Essentials in Bangladesh',
    template: '%s | Z Shop',
  },
  description:
    'Shop electronics, computers, audio, gaming, and home essentials at Z Shop. Prices in BDT. Cash on delivery nationwide.',
  applicationName: 'Z Shop',
  openGraph: {
    siteName: 'Z Shop',
    type: 'website',
    locale: 'en_BD',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Z Shop — everyday essentials in Bangladesh' }],
  },
  twitter: {
    card: 'summary_large_image',
  },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
    : {}),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const content = (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary focus:shadow-lift"
      >
        Skip to content
      </a>
      <StoreHeader cartSlot={<><WishlistLink /><CartLink /></>} />
      <main id="main" className="flex-1 pb-16 md:pb-0">
        {children}
      </main>
      <StoreFooter />
      <MobileBottomNav />
      <AIAdvisorDrawer />
      <MiniCartDrawer />
      <Toaster position="bottom-center" richColors closeButton />
      <AnalyticsConsent />
    </div>
  );

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('zshop-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen bg-page text-body antialiased">
        {clerkConfigured() ? <ClerkProvider>{content}</ClerkProvider> : content}
      </body>
    </html>
  );
}
