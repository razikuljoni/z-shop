import { InfoPage } from '@/components/store/InfoPage';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'About Z Shop',
  description: 'Learn how Z Shop serves shoppers across Bangladesh with clear BDT prices, cash on delivery, and order tracking.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <InfoPage
      title="About Z Shop"
      intro="Z Shop is a Bangladesh-focused online store for electronics, audio, computers, gaming, fashion, and home essentials."
    >
      <section>
        <h2>What we sell</h2>
        <p className="mt-2">
          Our catalog covers practical everyday products across categories such as audio and headphones,
          computers and tech, electronics, fashion and apparel, gaming and VR, and home and kitchen.
          Every listing shows the price in Bangladeshi Taka (৳) and its available variants and stock.
        </p>
      </section>
      <section>
        <h2>How ordering works</h2>
        <p className="mt-2">
          Add items to your cart and check out as a guest or with an account. Delivery charges are
          calculated from your district before you place the order, and all order totals are verified
          by our server. You can track an order using your order number and the mobile number entered
          at checkout.
        </p>
      </section>
      <section>
        <h2>Payment and delivery</h2>
        <p className="mt-2">
          Cash on Delivery is available across Bangladesh. Available payment methods and current
          delivery charges are always shown at checkout. Our team confirms orders by phone before
          dispatch.
        </p>
      </section>
      <section>
        <h2>Customer reviews</h2>
        <p className="mt-2">
          Reviews on Z Shop come only from customers with a delivered order of that product. Ratings
          and review counts are calculated from published reviews — no invented scores or testimonials.
        </p>
      </section>
    </InfoPage>
  );
}
