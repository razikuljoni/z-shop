import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth';
import { getStoreSettings } from '@/lib/store-settings';
import { sslcommerzConfigured } from '@/lib/payments';
import { saveSettingsAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin settings',
  robots: { index: false, follow: false },
};

const fieldClass = 'rounded-lg border border-line bg-card px-3 py-2 text-sm text-ink w-full';

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-input': 'Check the store name, support email, and non-negative delivery fees.',
  'ssl-not-ready': 'Online payments cannot be enabled until tested credentials are configured.',
};

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission('settings:manage', { page: true });
  const [{ error, notice }, settings] = await Promise.all([searchParams, getStoreSettings()]);
  const sslReady = sslcommerzConfigured() && process.env.SSLCOMMERZ_CHECKOUT_ENABLED === 'true';

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h2 className="text-lg font-bold text-ink">Store settings</h2>
        <p className="mt-1 text-sm text-body">Delivery fees, support contact details, and payment availability.</p>
      </div>
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{ERROR_MESSAGES[error] ?? 'Could not save settings.'}</p>}
      {notice && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">Settings saved.</p>}

      <form action={saveSettingsAction} className="grid gap-4 rounded-xl border border-line bg-card p-5 shadow-soft text-sm">
        <label className="grid gap-1">
          <span className="font-medium text-ink">Store name</span>
          <input name="storeName" required minLength={2} maxLength={100} defaultValue={settings.storeName} className={fieldClass} />
        </label>

        <fieldset className="grid gap-3 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-ink">Support</legend>
          <label className="grid gap-1">
            <span className="font-medium text-ink">Support phone</span>
            <input name="supportPhone" maxLength={30} defaultValue={settings.supportPhone} className={fieldClass} />
          </label>
          <label className="grid gap-1">
            <span className="font-medium text-ink">Support email</span>
            <input name="supportEmail" type="email" maxLength={160} defaultValue={settings.supportEmail} className={fieldClass} />
          </label>
          <label className="grid gap-1">
            <span className="font-medium text-ink">Support hours</span>
            <input name="supportHours" maxLength={100} defaultValue={settings.supportHours} className={fieldClass} />
          </label>
        </fieldset>

        <fieldset className="grid gap-3 rounded-lg border border-line p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-semibold text-ink">Delivery fees</legend>
          <label className="grid gap-1">
            <span className="font-medium text-ink">Inside Dhaka (৳)</span>
            <input name="insideDhakaFee" required inputMode="decimal" defaultValue={(settings.insideDhakaFee / 100).toFixed(2)} className={fieldClass} />
          </label>
          <label className="grid gap-1">
            <span className="font-medium text-ink">Outside Dhaka (৳)</span>
            <input name="outsideDhakaFee" required inputMode="decimal" defaultValue={(settings.outsideDhakaFee / 100).toFixed(2)} className={fieldClass} />
          </label>
        </fieldset>

        <fieldset className="grid gap-3 rounded-lg border border-line p-4">
          <legend className="px-1 text-sm font-semibold text-ink">Payments</legend>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="codEnabled" defaultChecked={settings.codEnabled} className="mt-1" />
            <span>
              <span className="font-medium text-ink">Cash on delivery</span>
              <span className="block text-xs text-muted">Live payment method; collects cash at delivery.</span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              name="sslcommerzEnabled"
              defaultChecked={settings.sslcommerzEnabled}
              disabled={!sslReady}
              className="mt-1"
            />
            <span>
              <span className="font-medium text-ink">SSLCommerz online payments</span>
              <span className="block text-xs text-muted">
                {sslReady
                  ? 'Enabled for checkout after credential and callback verification.'
                  : 'Unavailable until store credentials are configured and the payment flow is tested.'}
              </span>
            </span>
          </label>
        </fieldset>

        <button type="submit" className="inline-flex h-10 w-fit items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">
          Save settings
        </button>
      </form>
    </div>
  );
}
