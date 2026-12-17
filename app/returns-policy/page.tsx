import Link from 'next/link';
import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Returns and refunds',
  description: 'How return requests work for delivered Z Shop orders and what happens after review.',
  path: '/returns-policy',
});

export default function ReturnsPolicyPage() {
  return (
    <InfoPage
      title="Returns & refunds"
      intro="If something is wrong with a delivered order, you can request a return from your account."
    >
      <section>
        <h2>Requesting a return</h2>
        <ul className="mt-2">
          <li>Sign in and open the delivered order from your account.</li>
          <li>Submit a return request with a short reason describing the issue.</li>
          <li>Only one open return request can exist for an order at a time.</li>
        </ul>
      </section>
      <section>
        <h2>Review and decision</h2>
        <p className="mt-2">
          Our team reviews each request and either approves or rejects it. You can see the decision on
          the order page. If a request is rejected, you may submit a new request with additional details.
        </p>
      </section>
      <section>
        <h2>Approved returns</h2>
        <p className="mt-2">
          When a return is approved, the order is marked returned and any Cash on Delivery payment
          collected for it is recorded as refunded. Our team will contact you about returning the item
          and completing any refund. Return eligibility details are confirmed during review.
        </p>
      </section>
      <section>
        <h2>Delivery problems</h2>
        <p className="mt-2">
          If an order cannot be delivered and is sent back to us, it is marked returned to store and
          stock is restored automatically. See <Link href="/shipping">Shipping & delivery</Link> for more.
        </p>
      </section>
    </InfoPage>
  );
}
