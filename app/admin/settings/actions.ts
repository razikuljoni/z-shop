'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { parseTakaToPaisa } from '@/lib/admin-product-input';
import { getStoreSettings, saveStoreSettings } from '@/lib/store-settings';
import { sslcommerzConfigured } from '@/lib/payments';
import { isValidEmail } from '@/lib/validation';
import { writeAudit } from '@/lib/audit';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

export async function saveSettingsAction(formData: FormData) {
  const user = await requirePermission('settings:manage');
  const storeName = text(formData, 'storeName', 100);
  const supportPhone = text(formData, 'supportPhone', 30);
  const supportEmail = text(formData, 'supportEmail', 160);
  const supportHours = text(formData, 'supportHours', 100);
  const insideDhakaFee = parseTakaToPaisa(text(formData, 'insideDhakaFee', 30));
  const outsideDhakaFee = parseTakaToPaisa(text(formData, 'outsideDhakaFee', 30));
  const codEnabled = formData.get('codEnabled') === 'on';
  const sslRequested = formData.get('sslcommerzEnabled') === 'on';
  const sslReady = sslcommerzConfigured() && process.env.SSLCOMMERZ_CHECKOUT_ENABLED === 'true';

  if (storeName.length < 2) redirect('/admin/settings?error=invalid-input');
  if (supportEmail && !isValidEmail(supportEmail)) redirect('/admin/settings?error=invalid-input');
  if (insideDhakaFee === null || outsideDhakaFee === null) redirect('/admin/settings?error=invalid-input');
  if (sslRequested && !sslReady) redirect('/admin/settings?error=ssl-not-ready');

  const sslcommerzEnabled = sslRequested && sslReady;
  await saveStoreSettings({
    storeName,
    supportPhone,
    supportEmail,
    supportHours,
    insideDhakaFee,
    outsideDhakaFee,
    codEnabled,
    sslcommerzEnabled,
  });
  const saved = await getStoreSettings();
  await writeAudit(user, 'settings.update', 'StoreSettings', 'default', {
    insideDhakaFee: saved.insideDhakaFee,
    outsideDhakaFee: saved.outsideDhakaFee,
    codEnabled: saved.codEnabled,
    sslcommerzEnabled: saved.sslcommerzEnabled,
  });
  revalidatePath('/', 'layout');
  revalidatePath('/admin/settings');
  redirect('/admin/settings?notice=saved');
}
