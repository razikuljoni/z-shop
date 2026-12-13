import type { Metadata } from 'next';
import { UserProfile } from '@clerk/nextjs';
import { requireAccountUser } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Profile',
  robots: { index: false, follow: false },
};

export default async function ProfilePage() {
  const user = await requireAccountUser();

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-bold">Profile</h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-gray-500 dark:text-gray-400">Name</dt>
            <dd className="font-medium">{user.name ?? 'Not set'}</dd>
          </div>
          <div>
            <dt className="text-gray-500 dark:text-gray-400">Email</dt>
            <dd className="font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-gray-500 dark:text-gray-400">Role</dt>
            <dd className="font-medium">{user.role === 'ADMIN' ? 'Admin' : 'Customer'}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          Name, email, and password are managed by Clerk and mirrored to this account.
        </p>
      </section>

      <section>
        <h2 className="mb-3 font-bold">Manage sign-in details</h2>
        <UserProfile routing="hash" />
      </section>
    </div>
  );
}
