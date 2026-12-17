import Link from 'next/link';
import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Privacy policy',
  description: 'How Z Shop collects, uses, and protects your account and order information.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy policy"
      intro="This policy explains what information Z Shop uses to process orders and run your account."
    >
      <section>
        <h2>Information we collect</h2>
        <ul className="mt-2">
          <li>Order details you submit: name, mobile number, optional email, delivery address, district, and order notes.</li>
          <li>Account details when you sign in: name, email address, and profile image provided by our authentication provider.</li>
          <li>Order history, wishlist items, return requests, and product reviews linked to your account.</li>
          <li>A small amount of local storage and cookies needed for cart persistence, theme preference, recent order confirmation, and optional analytics consent.</li>
        </ul>
      </section>
      <section>
        <h2>How we use information</h2>
        <p className="mt-2">
          We use order details to confirm, pack, deliver, and support your orders, prevent abuse, and
          keep records of cancellations and returns. Account details power order history, saved
          addresses, wishlists, and verified-purchase reviews. We do not sell personal information.
        </p>
      </section>
      <section>
        <h2>Cookies and analytics</h2>
        <p className="mt-2">
          Necessary cookies keep your cart and session working. Optional analytics are loaded only
          after you accept the cookie banner, when analytics is configured. We do not send names,
          email addresses, phone numbers, or order details to analytics.
        </p>
      </section>
      <section>
        <h2>Service providers</h2>
        <p className="mt-2">
          We use Clerk for account authentication, Neon Postgres for data storage, and hosting and
          email providers where configured to operate the store. Payment providers receive only the
          information needed to process an enabled payment method.
        </p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p className="mt-2">
          You can decline optional analytics and still use the store. For questions about your
          account or order data, visit <Link href="/contact">Contact us</Link>. Our{' '}
          <Link href="/terms">Terms of service</Link> also apply.
        </p>
      </section>
    </InfoPage>
  );
}
