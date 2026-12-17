import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { CouponFields } from '@/components/admin/CouponFields';
import { updateCouponAction } from '../../actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit coupon',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-input': 'Check the coupon: code 3–40 uppercase letters/numbers, a valid discount, minimum subtotal, max uses, and expiry date.',
  'coupon-code-taken': 'That coupon code already exists.',
  'not-found': 'Coupon not found.',
};

export default async function EditCouponPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePermission('coupons:manage', { page: true });
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const coupon = await prisma.coupon.findUnique({ where: { id } });
  if (!coupon) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/admin/coupons" className="text-sm font-semibold text-primary hover:underline">← All coupons</Link>
      <h1 className="mt-3 text-2xl font-bold text-ink">Edit coupon</h1>
      <p className="mt-1 text-sm text-body">
        Used {coupon.usedCount}{coupon.maxUses !== null ? ` of ${coupon.maxUses}` : ''} times. Past orders keep their coupon snapshot.
      </p>
      {error && <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{ERROR_MESSAGES[error] ?? 'Could not save the coupon.'}</p>}
      <form action={updateCouponAction} className="mt-5 rounded-xl border border-line bg-card p-5 shadow-soft">
        <CouponFields values={{ ...coupon }} />
        <button type="submit" className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
          Save coupon
        </button>
      </form>
    </div>
  );
}
