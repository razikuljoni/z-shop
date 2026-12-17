import Link from 'next/link';
import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Terms of service',
  description: 'Terms that apply when you browse and order from Z Shop in Bangladesh.',
  path: '/terms',
});

export default function TermsPage() {
  return (
    <InfoPage
      title="Terms of service"
      intro="These terms apply when you use Z Shop to browse products and place orders."
    >
      <section>
        <h2>Orders and pricing</h2>
        <p className="mt-2">
          All prices are shown in Bangladeshi Taka (৳). Order totals, discounts, and delivery charges
          are recalculated by our server when you submit an order. We may cancel an order if an item
          is unavailable, the delivery address cannot be served, or the order cannot be confirmed by
          phone. If an order is cancelled before dispatch, any stock reservation is released.
        </p>
      </section>
      <section>
        <h2>Payment</h2>
        <p className="mt-2">
          Available payment methods are shown at checkout. Cash on Delivery orders are paid to the
          courier on delivery and are marked paid only after delivery is recorded.
        </p>
      </section>
      <section>
        <h2>Delivery</h2>
        <p className="mt-2">
          Delivery charges and zones are listed on the <Link href="/shipping">Shipping & delivery</Link>{' '}
          page and shown at checkout. Delivery timelines depend on the courier and your location.
        </p>
      </section>
      <section>
        <h2>Cancellations and returns</h2>
        <p className="mt-2">
          You may cancel an order before it is shipped by contacting support with your order number.
          Return requests for delivered orders are reviewed by our team as described on the{' '}
          <Link href="/returns-policy">Returns & refunds</Link> page.
        </p>
      </section>
      <section>
        <h2>Accounts and reviews</h2>
        <p className="mt-2">
          Keep your account access secure. Reviews may only be submitted for items from your own
          delivered orders, and we may hide reviews that breach these terms or contain abusive content.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p className="mt-2">
          We may update these terms as the store changes. The date at the top of this page shows when
          this version was last updated.
        </p>
      </section>
    </InfoPage>
  );
}
