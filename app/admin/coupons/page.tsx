import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';
import { CouponFields } from '@/components/admin/CouponFields';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { createCouponAction, deleteCouponAction, toggleCouponAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin coupons',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-input': 'Check the coupon: code 3–40 uppercase letters/numbers, a valid discount, minimum subtotal, max uses, and expiry date.',
  'coupon-code-taken': 'That coupon code already exists.',
  'not-found': 'Coupon not found.',
};

export default async function AdminCouponsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission('coupons:manage', { page: true });
  const { error, notice } = await searchParams;
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
  const now = new Date();

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-ink">Coupons</h2>
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{ERROR_MESSAGES[error] ?? 'Could not update the coupon.'}</p>}
      {notice && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">Coupon saved.</p>}

      <div className="overflow-x-auto rounded-xl border border-line bg-card">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Min order</th>
              <th className="px-4 py-3">Uses</th>
              <th className="px-4 py-3">Expires</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-6 text-body">No coupons yet.</td></tr>
            ) : coupons.map((coupon) => {
              const expired = coupon.expiresAt ? coupon.expiresAt.getTime() <= now.getTime() : false;
              return (
                <tr key={coupon.id} className="border-b border-line last:border-0 align-top">
                  <td className="px-4 py-3">
                    <span className="font-mono font-semibold text-ink">{coupon.code}</span>
                    {coupon.description && <span className="block text-xs text-muted">{coupon.description}</span>}
                  </td>
                  <td className="px-4 py-3">{coupon.discountType === 'PERCENT' ? `${coupon.value}%` : formatBdt(coupon.value)}</td>
                  <td className="px-4 py-3 tabular-nums">{formatBdt(coupon.minSubtotal)}</td>
                  <td className="px-4 py-3 tabular-nums">{coupon.usedCount}{coupon.maxUses !== null ? ` / ${coupon.maxUses}` : ''}</td>
                  <td className="px-4 py-3 text-xs">{coupon.expiresAt ? coupon.expiresAt.toLocaleDateString('en-BD', { dateStyle: 'medium' }) : 'Never'}</td>
                  <td className="px-4 py-3">
                    <span className={coupon.isActive && !expired ? 'rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success' : 'rounded-full bg-surface-muted px-2 py-0.5 text-xs font-semibold text-muted'}>
                      {!coupon.isActive ? 'Inactive' : expired ? 'Expired' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/coupons/${coupon.id}/edit`} className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:border-primary">
                        Edit
                      </Link>
                      <form action={toggleCouponAction}>
                        <input type="hidden" name="couponId" value={coupon.id} />
                        <input type="hidden" name="isActive" value={coupon.isActive ? 'false' : 'true'} />
                        <button type="submit" className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:border-primary">
                          {coupon.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                      </form>
                      <form action={deleteCouponAction}>
                        <input type="hidden" name="couponId" value={coupon.id} />
                        <ConfirmSubmitButton
                          confirmMessage="Delete this coupon? Past orders keep their coupon snapshot."
                          className="inline-flex h-8 items-center rounded-lg border border-danger/40 px-3 text-xs font-semibold text-danger hover:border-danger"
                        >
                          Delete
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form action={createCouponAction} className="rounded-xl border border-line bg-card p-5 shadow-soft">
        <h3 className="text-base font-bold text-ink">New coupon</h3>
        <div className="mt-3">
          <CouponFields />
        </div>
        <button type="submit" className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
          Create coupon
        </button>
      </form>
    </div>
  );
}
