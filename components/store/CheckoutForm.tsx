'use client';

import { useActionState, useState, useTransition } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Script from 'next/script';
import { Loader2, ShieldCheck, Tag, Truck, X } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field, Input, Select, Textarea, inputClass } from '@/components/ui/input';
import { BD_DISTRICTS, zoneForDistrict } from '@/lib/bd-location';
import {
  CHECKOUT_ERRORS,
  type CheckoutFormState,
  type CheckoutFormValues,
} from '@/lib/checkout-form';
import { formatPrice } from '@/lib/money';
import type { CartView } from '@/lib/cart';
import { placeOrderAction, previewCheckoutCoupon } from '@/app/checkout/actions';
import { cn } from '@/lib/utils';

interface CheckoutFormProps {
  initialValues: CheckoutFormValues;
  cart: CartView;
  buyNowVariantId: string | null;
  buyNowQuantity: number;
  idempotencyKey: string;
  couponCode: string;
  initialCoupon: { code: string; discount: number } | null;
  signedIn: boolean;
  paymentMethods: { value: string; label: string }[];
  deliveryFees: Record<'INSIDE_DHAKA' | 'OUTSIDE_DHAKA', number>;
  captchaSiteKey: string;
}

export function CheckoutForm({
  initialValues,
  cart,
  buyNowVariantId,
  buyNowQuantity,
  idempotencyKey,
  couponCode,
  initialCoupon,
  signedIn,
  paymentMethods,
  deliveryFees,
  captchaSiteKey,
}: CheckoutFormProps) {
  const [values, setValues] = useState<CheckoutFormValues>(initialValues);
  const [domSync, setDomSync] = useState(0);
  const [state, formAction, submitting] = useActionState<CheckoutFormState, FormData>(
    async (previous, formData) => {
      const result = await placeOrderAction(previous, formData);
      if (result.values) {
        setValues({ ...result.values });
        setDomSync((count) => count + 1);
      }
      return result;
    },
    {},
  );
  const [payment, setPayment] = useState(paymentMethods[0]?.value ?? 'COD');

  const [couponInput, setCouponInput] = useState(couponCode);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(initialCoupon);
  const [couponMessage, setCouponMessage] = useState(
    initialCoupon ? `Coupon applied — you save ${formatPrice(initialCoupon.discount)}.` : '',
  );
  const [checkingCoupon, startCoupon] = useTransition();

  const errors = state.fieldErrors ?? {};
  const zone = zoneForDistrict(values.district);
  const deliveryFee = values.district ? deliveryFees[zone] : null;
  const discount = appliedCoupon?.discount ?? 0;
  const total = Math.max(0, cart.subtotal - discount + (deliveryFee ?? 0));
  const hasIssues = cart.hasIssues;

  function update<K extends keyof CheckoutFormValues>(key: K, value: CheckoutFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function applyCoupon() {
    const code = couponInput.trim();
    if (!code) {
      setAppliedCoupon(null);
      setCouponMessage('Enter a coupon code.');
      return;
    }
    startCoupon(async () => {
      const result = await previewCheckoutCoupon({
        code,
        buyNowVariantId,
        buyNowQuantity,
      });
      if (result.ok) {
        setAppliedCoupon({ code: result.code, discount: result.discount });
        setCouponInput(result.code);
        setCouponMessage(`Coupon applied — you save ${formatPrice(result.discount)}.`);
      } else {
        setAppliedCoupon(null);
        setCouponMessage(result.message);
      }
    });
  }

  function removeCoupon() {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMessage('');
  }

  const zoneLabel = zone === 'INSIDE_DHAKA' ? 'Inside Dhaka' : 'Outside Dhaka';

  return (
    <form action={formAction} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <input type="hidden" name="buyNowVariantId" value={buyNowVariantId ?? ''} />
      <input type="hidden" name="buyNowQty" value={buyNowQuantity} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="couponCode" value={appliedCoupon?.code ?? couponInput} />
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="space-y-5">
        {state.error && (
          <div role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger">
            {state.error}
          </div>
        )}

        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-ink">Contact</h2>
            {signedIn ? (
              <span className="text-[13px] text-muted">Signed in</span>
            ) : (
              <Link href="/sign-in?redirect_url=%2Fcheckout" className="text-[13px] font-semibold text-primary hover:underline">
                Sign in
              </Link>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
              <Input
                id="fullName"
                name="fullName"
                autoComplete="name"
                value={values.fullName}
                onChange={(event) => update('fullName', event.target.value)}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'fullName-error' : undefined}
              />
            </Field>
            <Field label="Mobile number" htmlFor="phone" error={errors.phone} hint="We call this number to confirm your order.">
              <Input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={values.phone}
                onChange={(event) => update('phone', event.target.value)}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'phone-error' : 'phone-hint'}
              />
            </Field>
            <Field label="Email" htmlFor="email" optional error={errors.email} className="sm:col-span-2">
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={(event) => update('email', event.target.value)}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'email-error' : undefined}
              />
            </Field>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <h2 className="mb-4 text-lg font-semibold text-ink">Delivery address</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="District" htmlFor="district" error={errors.district}>
              <Select
                id="district"
                name="district"
                value={values.district}
                onChange={(event) => update('district', event.target.value)}
                aria-invalid={Boolean(errors.district)}
                aria-describedby={errors.district ? 'district-error' : undefined}
              >
                <option value="">Select district</option>
                {BD_DISTRICTS.map((district) => (
                  <option key={district} value={district}>
                    {district}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Area / thana" htmlFor="area" optional error={errors.area}>
              <Input
                id="area"
                name="area"
                autoComplete="address-level2"
                value={values.area}
                onChange={(event) => update('area', event.target.value)}
              />
            </Field>
            <Field label="Full address" htmlFor="address" error={errors.address} className="sm:col-span-2">
              <Textarea
                id="address"
                name="address"
                rows={3}
                autoComplete="street-address"
                placeholder="House, road, block, locality"
                value={values.address}
                onChange={(event) => update('address', event.target.value)}
                aria-invalid={Boolean(errors.address)}
                aria-describedby={errors.address ? 'address-error' : undefined}
              />
            </Field>
            <Field label="Landmark" htmlFor="landmark" optional error={errors.landmark} className="sm:col-span-2">
              <Input
                id="landmark"
                name="landmark"
                value={values.landmark}
                onChange={(event) => update('landmark', event.target.value)}
              />
            </Field>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2.5 text-[13px] text-body">
            <Truck size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
            <p>
              {values.district ? (
                <>
                  <span className="font-semibold text-ink">{zoneLabel}</span> · Delivery fee{' '}
                  <span className="font-semibold text-ink">{formatPrice(deliveryFee ?? 0)}</span>. Delivery time is
                  confirmed when we call to confirm your order.
                </>
              ) : (
                'Select your district to see the delivery fee. Zone is assigned automatically.'
              )}
            </p>
          </div>
          {signedIn && (
            <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-body">
              <input
                type="checkbox"
                name="saveAddress"
                className="h-5 w-5 rounded border-line-strong accent-primary"
              />
              Save this address to my account for next time
            </label>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <h2 className="mb-4 text-lg font-semibold text-ink">Payment</h2>
          <div className="space-y-2">
            {paymentMethods.map((method) => (
              <label
                key={method.value}
                className={cn(
                  'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm',
                  payment === method.value ? 'border-primary bg-primary-soft' : 'border-line bg-card',
                )}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method.value}
                  checked={payment === method.value}
                  onChange={() => setPayment(method.value)}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  <span className="block font-semibold text-ink">
                    {method.value === 'COD' ? `Pay ${formatPrice(total)} on delivery` : method.label}
                  </span>
                  <span className="text-muted">
                    {method.value === 'COD'
                      ? 'Cash on delivery — pay the rider when your order arrives. No advance payment.'
                      : 'You will be redirected to SSLCommerz to pay securely.'}
                  </span>
                </span>
              </label>
            ))}
            {errors.payment && <p className="text-[13px] font-medium text-danger">{errors.payment}</p>}
          </div>
          <div className="mt-4">
            <Field label="Order note" htmlFor="note" optional>
              <Textarea
                id="note"
                name="note"
                rows={2}
                maxLength={500}
                value={values.note}
                onChange={(event) => update('note', event.target.value)}
              />
            </Field>
          </div>
        </section>

        {captchaSiteKey && (
          <div className="cf-turnstile" data-sitekey={captchaSiteKey} />
        )}
        {captchaSiteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="lazyOnload" />}
      </div>

      <aside className="rounded-2xl border border-line bg-card p-5 shadow-soft lg:sticky lg:top-24">
        <h2 className="text-lg font-semibold text-ink">Order summary</h2>
        <ul className="mt-4 space-y-3">
          {cart.lines.map((line) => (
            <li key={line.id} className="flex gap-3">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                {line.image && (
                  <Image src={line.image} alt="" fill sizes="56px" className="object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="line-clamp-2 font-medium text-ink">{line.title}</p>
                <p className="text-[13px] text-muted">
                  {line.variantName} × {line.quantity}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">{formatPrice(line.total)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="checkout-coupon" className="mb-1.5 block text-sm font-medium text-ink">
            Coupon code
          </label>
          {appliedCoupon ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-success/30 bg-success-soft px-3 py-2 text-sm">
              <span className="flex items-center gap-1.5 font-semibold text-success">
                <Tag size={15} aria-hidden="true" /> {appliedCoupon.code}
              </span>
              <button
                type="button"
                onClick={removeCoupon}
                className="flex h-11 items-center gap-1 px-1 text-[13px] font-medium text-body hover:text-danger"
              >
                <X size={14} aria-hidden="true" /> Remove
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                key={`checkout-coupon-${domSync}`}
                id="checkout-coupon"
                value={couponInput}
                onChange={(event) => {
                  setCouponInput(event.target.value);
                  setCouponMessage('');
                }}
                maxLength={40}
                className={inputClass}
                placeholder="Enter coupon code"
                aria-invalid={Boolean(errors.coupon || (couponMessage && !appliedCoupon))}
                aria-describedby="checkout-coupon-status"
              />
              <button
                type="button"
                onClick={applyCoupon}
                disabled={checkingCoupon}
                className={cn(buttonVariants({ variant: 'secondary', size: 'md' }), 'shrink-0')}
              >
                {checkingCoupon ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : 'Apply'}
              </button>
            </div>
          )}
          <p
            id="checkout-coupon-status"
            aria-live="polite"
            className={cn(
              'mt-1.5 text-[13px]',
              errors.coupon || (couponMessage && !appliedCoupon) ? 'font-medium text-danger' : 'text-success',
            )}
          >
            {errors.coupon ?? couponMessage}
          </p>
        </div>

        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-body">Subtotal</dt>
            <dd className="font-medium tabular-nums text-ink">{formatPrice(cart.subtotal)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-success">
              <dt>Discount{appliedCoupon ? ` (${appliedCoupon.code})` : ''}</dt>
              <dd className="font-medium tabular-nums">−{formatPrice(discount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-body">Delivery</dt>
            <dd className="font-medium tabular-nums text-ink">
              {deliveryFee === null ? 'Select district' : formatPrice(deliveryFee)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2 text-base font-bold text-ink">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatPrice(total)}</dd>
          </div>
        </dl>

        {hasIssues && (
          <p className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-[13px] font-medium text-danger">
            {CHECKOUT_ERRORS['cart-has-issues']}{' '}
            <Link href="/cart" className="underline">
              Review cart
            </Link>
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          disabled={submitting || hasIssues}
          aria-busy={submitting}
          className="mt-4 w-full"
        >
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Placing order…
            </>
          ) : (
            'Place order'
          )}
        </Button>
        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted">
          <ShieldCheck size={15} aria-hidden="true" className="shrink-0 text-primary" />
          {signedIn ? 'Your order is linked to your account.' : 'Checking out as guest. You can create an account after ordering.'}
        </p>
      </aside>
    </form>
  );
}
