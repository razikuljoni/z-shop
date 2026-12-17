import type { ReactNode } from 'react';
import { requireAccountUser } from '@/lib/auth';
import { SignOutButton } from '@/components/store/SignOutButton';
import { AccountNav } from '@/components/store/AccountNav';

export const dynamic = 'force-dynamic';

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await requireAccountUser();

  return (
    <div className="container-checkout py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-[32px]">Your account</h1>
          <p className="mt-1 text-sm text-muted">
            {user.name ?? 'Customer'} · {user.email}
          </p>
        </div>
        <SignOutButton />
      </div>

      <div className="mt-5">
        <AccountNav isAdmin={user.role === 'ADMIN'} />
      </div>

      <div className="mt-6">{children}</div>
    </div>
  );
}
