import Link from 'next/link';
import { Banknote, Facebook } from 'lucide-react';

const SHOP_LINKS = [
  { label: 'All products', href: '/search' },
  { label: 'Offers', href: '/search?offers=1' },
  { label: 'New arrivals', href: '/search?sort=newest' },
  { label: 'Categories', href: '/search' },
];

const HELP_LINKS = [
  { label: 'Help centre', href: '/help' },
  { label: 'Track your order', href: '/track' },
  { label: 'Shipping & delivery', href: '/shipping' },
  { label: 'Returns & refunds', href: '/returns-policy' },
  { label: 'FAQ', href: '/faq' },
];

const COMPANY_LINKS = [
  { label: 'About Z Shop', href: '/about' },
  { label: 'Contact us', href: '/contact' },
  { label: 'Terms of service', href: '/terms' },
  { label: 'Privacy policy', href: '/privacy' },
  { label: 'Payment methods', href: '/payments' },
];

export function StoreFooter() {
  return (
    <footer className="mt-12 border-t border-line bg-card text-sm">
      <div className="container-page grid grid-cols-2 gap-8 py-10 md:grid-cols-4">
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">Shop</h2>
          <ul className="space-y-2 text-muted">
            {SHOP_LINKS.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="hover:text-primary hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">Help</h2>
          <ul className="space-y-2 text-muted">
            {HELP_LINKS.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="hover:text-primary hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">Company</h2>
          <ul className="space-y-2 text-muted">
            {COMPANY_LINKS.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className="hover:text-primary hover:underline">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-semibold text-ink">Contact</h2>
          <ul className="space-y-2 text-muted">
            <li>
              <Link href="/contact" className="hover:text-primary hover:underline">
                Message us
              </Link>
            </li>
            <li>
              <Link href="/track" className="hover:text-primary hover:underline">
                Order lookup by order ID + phone
              </Link>
            </li>
            <li className="flex items-center gap-2 pt-1 text-body">
              <Banknote size={16} className="text-primary" aria-hidden="true" />
              Cash on delivery
            </li>
          </ul>
          <div className="mt-4">
            <p className="mb-1.5 text-xs font-medium text-muted">Payment method</p>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-muted px-2.5 py-1.5 text-xs font-semibold text-ink">
              <Banknote size={14} aria-hidden="true" /> Cash on delivery
            </span>
          </div>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col items-center justify-between gap-4 py-6 text-xs text-muted sm:flex-row">
          <Link href="/" className="flex items-center gap-1 text-xl font-black" aria-label="Z Shop home">
            <span className="text-ink">Z</span>
            <span className="text-primary">SHOP</span>
          </Link>
          <div className="flex items-center gap-3">
            <span>Bangladesh</span>
            <span aria-hidden="true">·</span>
            <span>BDT ৳</span>
          </div>
        </div>
      </div>

      <div className="border-t border-line bg-surface-muted py-4">
        <div className="container-page flex flex-col items-center justify-between gap-2 text-[11px] text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} Z Shop. All rights reserved.</p>
          <p className="flex items-center gap-1.5">
            <Facebook size={12} aria-hidden="true" />
            Built with Next.js, Prisma, and Clerk. Icons by Lucide (ISC). UI patterns from shadcn/ui and Sonner (MIT).
          </p>
        </div>
      </div>
    </footer>
  );
}
