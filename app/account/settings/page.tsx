import type { Metadata } from 'next';
import { requireAccountUser } from '@/lib/auth';
import { updateNotificationsAction, updateProfileAction } from './actions';
import { ClerkProfile } from '@/components/store/ClerkProfile';
import { Field, Input } from '@/components/ui/input';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Settings',
  robots: { index: false, follow: false },
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const user = await requireAccountUser('/account/settings');
  const { saved, error } = await searchParams;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <div className="space-y-6">
        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <h2 className="text-lg font-semibold text-ink">Profile</h2>
          <p className="mt-1 text-sm text-muted">Your name and phone are used on orders and support calls.</p>
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
              {error}
            </p>
          )}
          {saved === 'profile' && (
            <p role="status" className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">
              Profile updated.
            </p>
          )}
          <form action={updateProfileAction} className="mt-4 grid gap-4">
            <Field label="Full name" htmlFor="profile-name">
              <Input id="profile-name" name="name" required minLength={2} maxLength={80} defaultValue={user.name ?? ''} autoComplete="name" />
            </Field>
            <Field label="Phone" htmlFor="profile-phone" hint="Bangladeshi mobile number, e.g. 01712345678." optional>
              <Input id="profile-phone" name="phone" type="tel" inputMode="tel" maxLength={24} defaultValue={user.phone ?? ''} autoComplete="tel" />
            </Field>
            <Field label="Email" htmlFor="profile-email" hint="Managed through your sign-in account below.">
              <Input id="profile-email" value={user.email} readOnly disabled className="bg-surface-muted" />
            </Field>
            <button type="submit" className={buttonVariants({ variant: 'primary', size: 'md', className: 'justify-self-start' })}>
              Save profile
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
          <h2 className="text-lg font-semibold text-ink">Notifications</h2>
          {saved === 'notifications' && (
            <p role="status" className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">
              Notification preferences saved.
            </p>
          )}
          <form action={updateNotificationsAction} className="mt-4 space-y-4">
            <label className="flex items-start gap-3 text-sm text-body">
              <input
                type="checkbox"
                name="notifyOrderUpdates"
                defaultChecked={user.notifyOrderUpdates}
                className="mt-0.5 h-5 w-5 rounded border-line-strong accent-primary"
              />
              <span>
                <span className="block font-medium text-ink">Order update emails</span>
                <span className="text-xs text-muted">Status changes and return decisions are sent to your account email.</span>
              </span>
            </label>
            <button type="submit" className={buttonVariants({ variant: 'primary', size: 'md', className: 'justify-self-start' })}>
              Save notifications
            </button>
          </form>
        </section>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-ink">Sign-in &amp; security</h2>
        <ClerkProfile />
      </section>
    </div>
  );
}
