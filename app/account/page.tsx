import type { Metadata } from 'next';
import { requireAccountUser } from '@/lib/auth';
import { ClerkProfile } from '@/components/store/ClerkProfile';

export const metadata: Metadata = {
  title: 'Profile',
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const user = await requireAccountUser();

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-card p-5">
        <h2 className="text-base font-semibold text-ink">Profile</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted">Name</dt>
            <dd className="font-medium text-ink">{user.name ?? 'Not set'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Email</dt>
            <dd className="break-all font-medium text-ink">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Role</dt>
            <dd className="font-medium text-ink">{user.role === 'ADMIN' ? 'Admin' : 'Customer'}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-muted">
          Name, email, and password are managed securely through your sign-in account.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-base font-semibold text-ink">Manage sign-in details</h2>
        <ClerkProfile />
      </section>
    </div>
  );
}
