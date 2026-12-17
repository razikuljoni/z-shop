import type { Metadata } from 'next';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeBdPhone } from '@/lib/validation';
import { setCustomerRoleAction } from './actions';
import type { Prisma } from '../../../prisma/generated/client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin customers',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-role': 'Choose a valid role.',
  'last-admin': 'Cannot demote the last admin account.',
  'no-clerk-account': 'This customer has no linked sign-in account to update.',
  'not-found': 'Customer not found.',
  'role-sync-failed': 'Could not sync the role with the sign-in provider. Try again.',
};

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string; notice?: string }>;
}) {
  await requirePermission('customers:view', { page: true });
  const { q: rawQ = '', error, notice } = await searchParams;
  const q = rawQ.trim().slice(0, 100);
  const phone = q ? normalizeBdPhone(q) : null;

  const where: Prisma.UserWhereInput | undefined = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          ...(phone ? [{ phone: { contains: phone } }] : []),
        ],
      }
    : undefined;

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      clerkId: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      createdAt: true,
      _count: { select: { orders: true } },
    },
  });

  const refusedGroups = users.length
    ? await prisma.order.groupBy({
        by: ['userId'],
        where: {
          userId: { in: users.map((user) => user.id) },
          status: { in: ['DELIVERY_FAILED', 'RETURNED_TO_STORE'] },
        },
        _count: { _all: true },
      })
    : [];
  const refusedByUser = new Map(
    refusedGroups.map((group) => [group.userId, group._count._all] as const),
  );

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-ink">Customers</h2>
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{ERROR_MESSAGES[error] ?? 'Could not update the customer role.'}</p>}
      {notice && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">Customer role updated.</p>}

      <form method="get" className="grid gap-2 rounded-xl border border-line bg-card p-4 sm:grid-cols-[1fr_auto]">
        <label className="sr-only" htmlFor="customer-search">Search customers</label>
        <input id="customer-search" name="q" defaultValue={q} placeholder="Name, email, or mobile" className="h-10 rounded-lg border border-line bg-card px-3 text-sm text-ink" />
        <button type="submit" className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover">Search</button>
      </form>

      {users.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-sm text-body">No customers found.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[880px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Delivery failures</th>
                <th className="px-4 py-3">Role</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-line last:border-0 align-top">
                  <td className="px-4 py-3">
                    <span className="font-medium text-ink">{user.name ?? 'Unnamed customer'}</span>
                    <span className="block text-xs text-muted">{user.email}</span>
                  </td>
                  <td className="px-4 py-3">
                    {user.phone ? <a href={`tel:${user.phone}`} className="font-semibold text-primary hover:underline">{user.phone}</a> : <span className="text-muted">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <a href={`/admin/orders?q=${encodeURIComponent(user.email)}`} className="font-semibold text-primary hover:underline">
                      {user._count.orders} orders
                    </a>
                  </td>
                  <td className="px-4 py-3 tabular-nums">{refusedByUser.get(user.id) ?? 0}</td>
                  <td className="px-4 py-3">
                    <form action={setCustomerRoleAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="customerId" value={user.id} />
                      <label className="sr-only" htmlFor={`role-${user.id}`}>Role for {user.email}</label>
                      <select id={`role-${user.id}`} name="role" defaultValue={user.role} disabled={!user.clerkId} className="h-8 rounded-lg border border-line bg-card px-2 text-xs text-ink">
                        <option value="CUSTOMER">Customer</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                      <button
                        type="submit"
                        disabled={!user.clerkId}
                        className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-xs font-semibold text-ink hover:border-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Save role
                      </button>
                      {!user.clerkId && <span className="text-xs text-muted">No linked sign-in</span>}
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
