'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { ProductStatus } from '../../prisma/generated/client';

export async function setProductStatus(formData: FormData) {
  await requireAdmin();

  const productId = String(formData.get('productId') ?? '');
  const status = String(formData.get('status') ?? '');
  if (!productId) throw new Error('Product is required');
  if (status !== 'ACTIVE' && status !== 'DRAFT') throw new Error('Invalid product status');

  await prisma.product.update({
    where: { id: productId },
    data: { status: status as ProductStatus },
  });

  revalidatePath('/');
  revalidatePath('/admin');
}
