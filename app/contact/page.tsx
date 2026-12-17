import Link from 'next/link';
import { Mail, Phone } from 'lucide-react';
import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';
import { getStoreSettings } from '@/lib/store-settings';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  title: 'Contact us',
  description: 'Find the right way to reach Z Shop for order updates, returns, and account help.',
  path: '/contact',
});

export default async function ContactPage() {
  const settings = await getStoreSettings();
  const hasChannels = Boolean(settings.supportPhone || settings.supportEmail || settings.supportHours);
  return (
    <InfoPage
      title="Contact us"
      intro="For order-specific questions, your account order page and tracking lookup are the fastest routes."
    >
      <section>
        <h2>Order help</h2>
        <ul className="mt-2 space-y-1">
          <li>
            Track any order with your order number and checkout mobile number on the{' '}
            <Link href="/track">order tracking page</Link>.
          </li>
          <li>
            Signed-in customers can view order history, invoices, and return options under{' '}
            <Link href="/account/orders">your orders</Link>.
          </li>
          <li>
            For an approved return or delivery issue, reply to your order confirmation or use the
            support details below once configured.
          </li>
        </ul>
      </section>
      {hasChannels && (
        <section>
          <h2>Store support</h2>
          <ul className="mt-2 space-y-2">
            {settings.supportPhone && (
              <li className="flex items-center gap-2">
                <Phone size={16} className="text-primary" aria-hidden="true" />
                <a href={`tel:${settings.supportPhone.replace(/[^\d+]/g, '')}`}>{settings.supportPhone}</a>
              </li>
            )}
            {settings.supportEmail && (
              <li className="flex items-center gap-2">
                <Mail size={16} className="text-primary" aria-hidden="true" />
                <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a>
              </li>
            )}
            {settings.supportHours && <li>Support hours: {settings.supportHours}</li>}
          </ul>
        </section>
      )}
      <section>
        <h2>Returns</h2>
        <p className="mt-2">
          Return requests can be submitted from a delivered order in your account. Review the{' '}
          <Link href="/returns-policy">returns and refunds page</Link> for how the process works.
        </p>
      </section>
    </InfoPage>
  );
}
