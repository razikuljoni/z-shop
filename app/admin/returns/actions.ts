'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { approveReturn, rejectReturn } from '@/lib/returns';
import { notifyReturnDecided } from '@/lib/order-notifications';
import { writeAudit } from '@/lib/audit';

function note(formData: FormData): string | undefined {
  const raw = formData.get('adminNote');
  return typeof raw === 'string' ? raw.trim().slice(0, 500) || undefined : undefined;
}

export async function approveReturnAction(formData: FormData) {
  const user = await requirePermission('returns:manage');
  const returnId = String(formData.get('returnId') ?? '').trim();
  if (!returnId) redirect('/admin/returns?error=not-found');
  const result = await approveReturn(returnId);
  if (!result.ok) redirect(`/admin/returns?error=${encodeURIComponent(result.reason)}`);
  await writeAudit(user, 'return.approve', 'ReturnRequest', returnId, { adminNote: note(formData) ?? null });
  await notifyReturnDecided(returnId);
  revalidatePath('/admin/returns');
  revalidatePath('/account/orders');
  redirect('/admin/returns?notice=approved');
}

export async function rejectReturnAction(formData: FormData) {
  const user = await requirePermission('returns:manage');
  const returnId = String(formData.get('returnId') ?? '').trim();
  if (!returnId) redirect('/admin/returns?error=not-found');
  const result = await rejectReturn(returnId, note(formData));
  if (!result.ok) redirect(`/admin/returns?error=${encodeURIComponent(result.reason)}`);
  await writeAudit(user, 'return.reject', 'ReturnRequest', returnId, { adminNote: note(formData) ?? null });
  await notifyReturnDecided(returnId);
  revalidatePath('/admin/returns');
  revalidatePath('/account/orders');
  redirect('/admin/returns?notice=rejected');
}
