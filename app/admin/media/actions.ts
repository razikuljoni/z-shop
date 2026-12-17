'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requirePermission } from '@/lib/auth';
import { isAllowedImageUrl } from '@/lib/media';
import { prisma } from '@/lib/prisma';
import { writeAudit } from '@/lib/audit';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

export async function createMediaAssetAction(formData: FormData) {
  const user = await requirePermission('media:manage');
  const url = text(formData, 'url', 2000);
  const alt = text(formData, 'alt', 200);
  if (!isAllowedImageUrl(url)) redirect('/admin/media?error=invalid-url');
  try {
    const asset = await prisma.mediaAsset.create({ data: { url, alt, createdBy: user.email } });
    await writeAudit(user, 'media.create', 'MediaAsset', asset.id, { url });
  } catch {
    redirect('/admin/media?error=duplicate-url');
  }
  revalidatePath('/admin/media');
  redirect('/admin/media?notice=added');
}

export async function deleteMediaAssetAction(formData: FormData) {
  const user = await requirePermission('media:manage');
  const id = text(formData, 'assetId', 64);
  if (!id) redirect('/admin/media?error=not-found');
  const deleted = await prisma.mediaAsset.deleteMany({ where: { id } });
  if (deleted.count !== 1) redirect('/admin/media?error=not-found');
  await writeAudit(user, 'media.delete', 'MediaAsset', id);
  revalidatePath('/admin/media');
  redirect('/admin/media?notice=deleted');
}
