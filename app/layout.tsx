import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import './globals.css';
import { StoreHeader } from '@/components/store/StoreHeader';
import { StoreFooter } from '@/components/store/StoreFooter';
import { CartLink } from '@/components/store/CartLink';
import { WishlistLink } from '@/components/store/WishlistLink';
import { AIAdvisorDrawer } from '@/components/AIAdvisorDrawer';
import { clerkConfigured } from '@/lib/clerk-config';
import { siteUrl } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: 'Z Shop | Electronics, Audio & Home Essentials in Bangladesh',
    template: '%s | Z Shop',
  },
  description:
    'Shop electronics, computers, audio, gaming, and home essentials at Z Shop. Prices in BDT. Cash on delivery at launch.',
  applicationName: 'Z Shop',
  openGraph: {
    siteName: 'Z Shop',
    type: 'website',
    locale: 'en_BD',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const content = (
    <div className="flex min-h-screen flex-col">
      <StoreHeader cartSlot={<><WishlistLink /><CartLink /></>} />
      <main className="flex-1">{children}</main>
      <StoreFooter />
      <AIAdvisorDrawer />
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
      <body
        suppressHydrationWarning
        className="bg-gray-100 dark:bg-slate-950 text-gray-900 dark:text-gray-100 min-h-screen antialiased"
      >
        {clerkConfigured() ? <ClerkProvider>{content}</ClerkProvider> : content}
      </body>
    </html>
  );
}
