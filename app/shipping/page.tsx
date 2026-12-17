import Link from 'next/link';
import { InfoPage } from '@/components/store/InfoPage';
import { formatBdt } from '@/lib/money';
import { pageMetadata } from '@/lib/seo';
import { feesFromSettings, getStoreSettings } from '@/lib/store-settings';

export const dynamic = 'force-dynamic';

export const metadata = pageMetadata({
  title: 'Shipping and delivery',
  description: 'Delivery zones, charges, and order dispatch information for Z Shop orders in Bangladesh.',
  path: '/shipping',
});

export default async function ShippingPage() {
  const fees = feesFromSettings(await getStoreSettings());
  return (
    <InfoPage
      title="Shipping & delivery"
      intro="We deliver across Bangladesh with delivery charges based on your district zone."
    >
      <section>
        <h2>Delivery charges</h2>
        <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted text-xs uppercase tracking-wide text-muted">
              <tr>
                <th scope="col" className="px-4 py-3">Zone</th>
                <th scope="col" className="px-4 py-3">Delivery charge</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-line">
                <td className="px-4 py-3 font-semibold text-ink">Inside Dhaka</td>
                <td className="px-4 py-3">{formatBdt(fees.INSIDE_DHAKA)}</td>
              </tr>
              <tr className="border-t border-line">
                <td className="px-4 py-3 font-semibold text-ink">Outside Dhaka</td>
                <td className="px-4 py-3">{formatBdt(fees.OUTSIDE_DHAKA)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted">
          The exact fee is shown at checkout after you select your district. If delivery charges are
          changed, the new amount applies to orders placed after the change.
        </p>
      </section>
      <section>
        <h2>Order processing</h2>
        <p className="mt-2">
          Orders are confirmed by phone before dispatch. We cannot guarantee a specific delivery time
          on this page; the courier handles final delivery to the address you provide. Please keep
          your phone reachable after placing an order.
        </p>
      </section>
      <section>
        <h2>Tracking your order</h2>
        <p className="mt-2">
          You can follow your order status on the <Link href="/track">Track order</Link> page using the
          order number and checkout mobile number. Signed-in customers can also see orders under{' '}
          <Link href="/account/orders">your account</Link>.
        </p>
      </section>
      <section>
        <h2>Delivery issues</h2>
        <p className="mt-2">
          If a delivery attempt fails because nobody is available or the address cannot be reached,
          our team will follow up using your contact number and update the order status.
        </p>
      </section>
    </InfoPage>
  );
}
