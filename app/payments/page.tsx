import Link from 'next/link';
import { Banknote, CreditCard } from 'lucide-react';
import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';
import { sslcommerzConfigured } from '@/lib/payments';
import { getStoreSettings } from '@/lib/store-settings';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  title: 'Payment methods',
  description: 'Payment options available on Z Shop orders, including cash on delivery.',
  path: '/payments',
});

export default async function PaymentsPage() {
  const settings = await getStoreSettings();
  const onlineEnabled = settings.sslcommerzEnabled && sslcommerzConfigured();
  return (
    <InfoPage
      title="Payment methods"
      intro="The payment options available for your order are always shown at checkout."
    >
      <section>
        <h2>Available methods</h2>
        <ul className="mt-3 space-y-3">
          {settings.codEnabled && (
            <li className="flex items-start gap-3 rounded-xl border border-line bg-card p-4 shadow-soft">
              <Banknote size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-semibold text-ink">Cash on Delivery</p>
                <p className="text-sm text-body">
                  Pay in cash when the courier hands over your order. Available across Bangladesh.
                </p>
              </div>
            </li>
          )}
          {onlineEnabled && (
            <li className="flex items-start gap-3 rounded-xl border border-line bg-card p-4 shadow-soft">
              <CreditCard size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-semibold text-ink">Online payment</p>
                <p className="text-sm text-body">
                  Pay securely through the online payment gateway shown at checkout. Your order is
                  marked paid only after the payment is verified by our server.
                </p>
              </div>
            </li>
          )}
        </ul>
      </section>
      <section>
        <h2>Payment safety</h2>
        <p className="mt-2">
          Prices, discounts, and delivery fees are recalculated on our server before an order is
          created. We never ask for card details over phone or chat, and Cash on Delivery orders are
          marked paid only when the order is delivered.
        </p>
      </section>
      <section>
        <h2>Refunds</h2>
        <p className="mt-2">
          Refunds for approved returns follow the process described on the{' '}
          <Link href="/returns-policy">Returns & refunds</Link> page.
        </p>
      </section>
    </InfoPage>
  );
}
