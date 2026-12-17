import type { Metadata } from 'next';
import Link from 'next/link';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { CART_COUPON_COOKIE } from '@/lib/cart-session';
import { checkoutPaymentMethods, loadCheckoutCart, previewCoupon } from '@/lib/checkout-data';
import { captchaSiteKey } from '@/lib/checkout-guard';
import type { CheckoutFormValues } from '@/lib/checkout-form';
import { BD_DISTRICTS } from '@/lib/bd-location';
import { prisma } from '@/lib/prisma';
import { sslcommerzConfigured } from '@/lib/payments';
import { CheckoutForm } from '@/components/store/CheckoutForm';
import { feesFromSettings, getStoreSettings } from '@/lib/store-settings';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; buyNow?: string; qty?: string }>;
}) {
  const { buyNow: buyNowParam, qty: qtyParam } = await searchParams;
  const [user, { cart, buyNowVariantId, buyNowQuantity }, cookieStore, settings] = await Promise.all([
    getCurrentUser(),
    loadCheckoutCart({
      buyNowVariantId: buyNowParam ?? null,
      buyNowQuantity: Number(qtyParam ?? 1),
    }),
    cookies(),
    getStoreSettings(),
  ]);

  if (cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <h1 className="text-2xl font-bold text-ink sm:text-[32px]">Checkout</h1>
        <p className="mt-2 text-sm text-body">Your cart is empty.</p>
        <Link href="/search" className="mt-5 inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover">
          Browse products
        </Link>
      </div>
    );
  }

  const defaultAddress = user
    ? await prisma.address.findFirst({
        where: { userId: user.id },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      })
    : null;
  const district = defaultAddress && (BD_DISTRICTS as readonly string[]).includes(defaultAddress.city)
    ? defaultAddress.city
    : '';
  const initialValues: CheckoutFormValues = {
    fullName: defaultAddress?.recipient ?? user?.name ?? '',
    phone: defaultAddress?.phone ?? '',
    email: user?.email ?? '',
    district,
    area: defaultAddress?.area ?? '',
    address: defaultAddress?.line1 ?? '',
    landmark: defaultAddress?.line2 ?? '',
    note: '',
  };

  const couponCookie = (cookieStore.get(CART_COUPON_COOKIE)?.value ?? '').trim().toUpperCase();
  let initialCoupon: { code: string; discount: number } | null = null;
  if (couponCookie && !cart.hasIssues) {
    const preview = await previewCoupon(couponCookie, cart.subtotal);
    if (preview.ok) initialCoupon = { code: preview.code, discount: preview.discount };
  }

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-[32px]">Checkout</h1>
          <p className="mt-1 text-sm text-body">
            {buyNowVariantId ? 'Buy Now checkout — your cart is left untouched.' : 'Cash on delivery available nationwide.'}
          </p>
        </div>
        <Link
          href={buyNowVariantId ? `/products` : '/cart'}
          className="text-sm font-semibold text-primary hover:underline"
        >
          ← Back to {buyNowVariantId ? 'shopping' : 'cart'}
        </Link>
      </div>
      <CheckoutForm
        key={`${buyNowVariantId ?? 'cart'}-${cart.itemCount}-${cart.subtotal}`}
        initialValues={initialValues}
        cart={cart}
        buyNowVariantId={buyNowVariantId}
        buyNowQuantity={buyNowQuantity}
        idempotencyKey={randomUUID()}
        couponCode={initialCoupon?.code ?? ''}
        initialCoupon={initialCoupon}
        signedIn={Boolean(user)}
        paymentMethods={checkoutPaymentMethods(
          settings.sslcommerzEnabled && sslcommerzConfigured(),
          settings.codEnabled,
        )}
        deliveryFees={feesFromSettings(settings)}
        captchaSiteKey={captchaSiteKey()}
      />
    </div>
  );
}
