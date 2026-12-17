'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { changeCustomerRole } from '@/lib/customers';
import { writeAudit } from '@/lib/audit';

export async function setCustomerRoleAction(formData: FormData) {
  const user = await requirePermission('roles:manage');
  const customerId = String(formData.get('customerId') ?? '').trim();
  const role = String(formData.get('role') ?? '').trim();
  if (!customerId) redirect('/admin/customers?error=not-found');

  let result;
  try {
    result = await changeCustomerRole(customerId, role);
  } catch (error) {
    console.warn('[admin] role sync failed:', error instanceof Error ? error.message : error);
    redirect('/admin/customers?error=role-sync-failed');
  }
  if (!result.ok) redirect(`/admin/customers?error=${encodeURIComponent(result.reason)}`);
  await writeAudit(user, 'customer.role', 'User', customerId, { role: result.role });

  revalidatePath('/admin/customers');
  revalidatePath('/admin');
  redirect('/admin/customers?notice=role-updated');
}
