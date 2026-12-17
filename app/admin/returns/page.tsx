import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { formatBdt } from '@/lib/money';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { approveReturnAction, rejectReturnAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin returns',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  'invalid-state': 'This return was already decided or the order is no longer eligible.',
  'not-found': 'Return request not found.',
};

const STATUS_TONES: Record<string, string> = {
  PENDING: 'bg-warning-soft text-warning',
  APPROVED: 'bg-success-soft text-success',
  REJECTED: 'bg-danger-soft text-danger',
};

export default async function AdminReturnsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await requirePermission('returns:manage', { page: true });
  const { error, notice } = await searchParams;
  const requests = await prisma.returnRequest.findMany({
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    take: 150,
    include: {
      order: {
        select: {
          id: true,
          orderNumber: true,
          total: true,
          paymentMethod: true,
          paymentStatus: true,
          shippingName: true,
          shippingPhone: true,
          status: true,
        },
      },
      user: { select: { email: true, name: true } },
    },
  });

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-ink">Returns</h2>
      {error && <p role="alert" className="rounded-lg bg-danger-soft px-4 py-3 text-sm font-medium text-danger">{ERROR_MESSAGES[error] ?? 'Could not update the return.'}</p>}
      {notice && <p role="status" className="rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">Return {notice}.</p>}

      {requests.length === 0 ? (
        <p className="rounded-xl border border-line bg-card p-6 text-sm text-body">No return requests yet.</p>
      ) : (
        <div className="space-y-3">
          {requests.map((request) => (
            <article key={request.id} className="rounded-xl border border-line bg-card p-4 shadow-soft sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/admin/orders/${request.order.id}`} className="font-mono font-semibold text-primary hover:underline">
                    {request.order.orderNumber}
                  </Link>
                  <p className="text-xs text-muted">
                    {request.order.shippingName} · {request.order.shippingPhone} · {request.user.email}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONES[request.status]}`}>
                  {request.status}
                </span>
              </div>
              <p className="mt-3 text-sm text-body">
                <span className="font-semibold text-ink">Reason:</span> {request.reason}
              </p>
              <p className="mt-1 text-xs text-muted">
                Order {request.order.status} · {request.order.paymentMethod} {request.order.paymentStatus} · {formatBdt(request.order.total)}
                {request.adminNote ? ` · Admin note: ${request.adminNote}` : ''}
              </p>
              {request.status === 'PENDING' && (
                <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                  <form action={approveReturnAction}>
                    <input type="hidden" name="returnId" value={request.id} />
                    <ConfirmSubmitButton
                      confirmMessage="Approve this return? The order becomes RETURNED, stock is restored, and collected COD payment is marked REFUNDED."
                      className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                    >
                      Approve return
                    </ConfirmSubmitButton>
                  </form>
                  <form action={rejectReturnAction} className="grid gap-2">
                    <input type="hidden" name="returnId" value={request.id} />
                    <label htmlFor={`reject-${request.id}`} className="text-xs font-semibold text-muted">Rejection note (optional)</label>
                    <input id={`reject-${request.id}`} name="adminNote" maxLength={500} className="h-9 rounded-lg border border-line bg-card px-3 text-sm text-ink" />
                    <button type="submit" className="inline-flex h-9 w-fit items-center rounded-lg border border-danger/40 px-4 text-sm font-semibold text-danger hover:border-danger">
                      Reject return
                    </button>
                  </form>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
