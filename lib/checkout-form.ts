export type CheckoutField =
  | 'fullName'
  | 'phone'
  | 'email'
  | 'district'
  | 'area'
  | 'address'
  | 'landmark'
  | 'coupon'
  | 'payment';

export interface CheckoutFormValues {
  fullName: string;
  phone: string;
  email: string;
  district: string;
  area: string;
  address: string;
  landmark: string;
  note: string;
}

export interface CheckoutFormState {
  error?: string;
  fieldErrors?: Partial<Record<CheckoutField, string>>;
  values?: CheckoutFormValues;
}

export const CHECKOUT_ERRORS: Record<string, string> = {
  'empty-cart': 'Your cart is empty.',
  'cart-has-issues': 'Some items are no longer available or exceed stock. Review your cart.',
  'no-address': 'Add your delivery details.',
  'invalid-coupon': 'That coupon is not valid for this order.',
  'invalid-input': 'Check the highlighted fields and try again.',
  'payment-unavailable': 'Online payment is not available right now — please pay cash on delivery.',
  'payment-failed': 'Online payment did not complete. Choose cash on delivery or try again.',
  'blocked-phone': 'Cash on delivery is not available for this number. Please contact support.',
  'rate-limited': 'Too many orders from this number in a short time. Please wait a few minutes.',
  'captcha-failed': 'Verification failed. Please try again.',
  spam: 'Your order could not be submitted. Please try again.',
};
