import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth';
import { AdminNav } from '@/components/admin/AdminNav';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePermission('dashboard:view', { page: true });
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Admin</h1>
          <p className="mt-0.5 text-sm text-body">Store operations</p>
        </div>
        <a href="/account" className="text-sm font-semibold text-primary hover:underline">
          Back to account
        </a>
      </div>
      <AdminNav />
      <div className="pt-6">{children}</div>
    </div>
  );
}
