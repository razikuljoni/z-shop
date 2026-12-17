import Link from 'next/link';
import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Frequently asked questions',
  description: 'Answers about ordering, delivery, cash on delivery, tracking, returns, and reviews at Z Shop.',
  path: '/faq',
});

const FAQS = [
  {
    q: 'Do I need an account to order?',
    a: 'No. You can check out as a guest with your name, mobile number, and delivery address. Creating an account adds order history, saved addresses, a wishlist, and faster return requests.',
  },
  {
    q: 'Which payment methods are available?',
    a: 'Cash on Delivery is available nationwide. Any other payment method shown at checkout is available on those same terms; the checkout page always lists the methods currently enabled.',
  },
  {
    q: 'How is the delivery fee calculated?',
    a: 'The fee depends on your district zone: Inside Dhaka or Outside Dhaka. The exact amount for your address appears in the checkout summary before you place the order.',
  },
  {
    q: 'How do I track my order?',
    a: 'Go to the Track order page and enter your order number and the mobile number used at checkout. You can also sign in and open the order from your account.',
  },
  {
    q: 'Can I cancel or change my order?',
    a: 'Orders can be cancelled before they are handed to the courier. Once an order is shipped, contact support with your order number for delivery options.',
  },
  {
    q: 'How do returns work?',
    a: 'After an order is marked delivered, you can submit a return request from the order page in your account. Our team reviews the request and updates its status. See Returns & refunds for details.',
  },
  {
    q: 'Why can I only review products I bought?',
    a: 'Reviews are limited to delivered purchases so ratings stay tied to verified orders. Each delivered item can be reviewed once.',
  },
  {
    q: 'Is my personal information safe?',
    a: 'We use your details to process and deliver orders and to provide account features. Read our Privacy policy to see what we store and how cookies are used.',
  },
];

export default function FaqPage() {
  return (
    <InfoPage
      title="Frequently asked questions"
      intro="Short answers about shopping, delivery, returns, and your account."
    >
      <div className="space-y-3">
        {FAQS.map((item) => (
          <details key={item.q} className="rounded-xl border border-line bg-card p-4 shadow-soft">
            <summary className="cursor-pointer list-none text-sm font-semibold text-ink marker:hidden">
              {item.q}
            </summary>
            <p className="mt-2 text-sm text-body">{item.a}</p>
          </details>
        ))}
      </div>
      <p className="text-sm">
        Still need help? Visit <Link href="/help">Help centre</Link> or <Link href="/contact">Contact us</Link>.
      </p>
    </InfoPage>
  );
}
