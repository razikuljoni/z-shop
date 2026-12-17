import type { CouponInput } from '@/lib/admin-coupons';

const inputClass =
  'rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30';

export function CouponFields({ values }: { values?: Partial<CouponInput> & { id?: string } }) {
  const expires = values?.expiresAt ? values.expiresAt.toISOString().slice(0, 10) : '';
  const minSubtotal = values?.minSubtotal ? (values.minSubtotal / 100).toFixed(2).replace(/\.00$/, '') : '';
  return (
    <div className="grid gap-3 text-sm">
      {values?.id && <input type="hidden" name="couponId" value={values.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className="font-medium text-ink">Code</span>
          <input name="code" required maxLength={40} defaultValue={values?.code ?? ''} placeholder="WELCOME10" className={inputClass} />
        </label>
        <label className="grid gap-1">
          <span className="font-medium text-ink">Description (optional)</span>
          <input name="description" maxLength={200} defaultValue={values?.description ?? ''} className={inputClass} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className="font-medium text-ink">Type</span>
          <select name="discountType" defaultValue={values?.discountType ?? 'PERCENT'} className={inputClass}>
            <option value="PERCENT">Percent %</option>
            <option value="FIXED">Fixed ৳</option>
          </select>
        </label>
        <label className="grid gap-1">
          <span className="font-medium text-ink">Value (% or ৳)</span>
          <input
            name="value"
            required
            inputMode="decimal"
            defaultValue={values?.value !== undefined ? (values.discountType === 'PERCENT' ? values.value : (values.value / 100).toFixed(2)) : ''}
            className={inputClass}
          />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1">
          <span className="font-medium text-ink">Min subtotal ৳</span>
          <input name="minSubtotal" inputMode="decimal" placeholder="0" defaultValue={minSubtotal} className={inputClass} />
        </label>
        <label className="grid gap-1">
          <span className="font-medium text-ink">Max uses</span>
          <input name="maxUses" inputMode="numeric" placeholder="Unlimited" defaultValue={values?.maxUses ?? ''} className={inputClass} />
        </label>
        <label className="grid gap-1">
          <span className="font-medium text-ink">Expires</span>
          <input name="expiresAt" type="date" defaultValue={expires} className={inputClass} />
        </label>
      </div>
    </div>
  );
}
