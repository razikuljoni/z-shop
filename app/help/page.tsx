import Link from 'next/link';
import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Help centre',
  description: 'Find help with tracking orders, delivery, payments, returns, and FAQ at Z Shop.',
  path: '/help',
});

const HELP_LINKS = [
  { href: '/track', title: 'Track your order', body: 'Look up status with your order number and checkout mobile number.' },
  { href: '/shipping', title: 'Shipping & delivery', body: 'Delivery zones, charges, and dispatch process.' },
  { href: '/returns-policy', title: 'Returns & refunds', body: 'How to request a return on a delivered order.' },
  { href: '/payments', title: 'Payment methods', body: 'Payment options and how COD orders are charged.' },
  { href: '/faq', title: 'FAQ', body: 'Answers to common questions about shopping at Z Shop.' },
  { href: '/contact', title: 'Contact us', body: 'Support channels and order help routes.' },
];

export default function HelpPage() {
  return (
    <InfoPage title="Help centre" intro="Guides for orders, delivery, payments, and returns.">
      <ul className="grid gap-3 sm:grid-cols-2">
        {HELP_LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="block rounded-xl border border-line bg-card p-4 shadow-soft transition-colors hover:border-primary hover:bg-primary-soft/40"
            >
              <span className="block font-semibold text-ink">{link.title}</span>
              <span className="mt-1 block text-sm text-body">{link.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </InfoPage>
  );
}
