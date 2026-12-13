'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { DeliveryZone } from '../../../prisma/generated/client';

function value(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function fail(message: string): never {
  redirect(`/account/addresses?error=${encodeURIComponent(message)}`);
}

export async function addAddress(formData: FormData) {
  const user = await requireAccountUser();

  const recipient = value(formData, 'recipient', 120);
  const phone = value(formData, 'phone', 20);
  const line1 = value(formData, 'line1', 200);
  const line2 = value(formData, 'line2', 200);
  const city = value(formData, 'city', 100);
  const area = value(formData, 'area', 100);
  const postalCode = value(formData, 'postalCode', 20);
  const zoneValue = value(formData, 'zone', 20);

  if (!recipient || !phone || !line1 || !city) {
    fail('Fill recipient, phone, address, and city.');
  }
  if (!/^[0-9+\-\s]{6,20}$/.test(phone)) {
    fail('Enter a valid phone number.');
  }
  if (zoneValue !== 'INSIDE_DHAKA' && zoneValue !== 'OUTSIDE_DHAKA') {
    fail('Choose a delivery zone.');
  }
  const zone: DeliveryZone = zoneValue;

  const existing = await prisma.address.count({ where: { userId: user.id } });
  const makeDefault = formData.get('isDefault') === 'on' || existing === 0;

  if (makeDefault) {
    await prisma.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  }

  await prisma.address.create({
    data: {
      userId: user.id,
      recipient,
      phone,
      line1,
      line2: line2 || null,
      city,
      area: area || null,
      postalCode: postalCode || null,
      zone,
      isDefault: makeDefault,
    },
  });

  revalidatePath('/account/addresses');
  redirect('/account/addresses');
}

export async function deleteAddress(formData: FormData) {
  const user = await requireAccountUser();
  const id = value(formData, 'id', 64);
  if (!id) fail('Address not found.');

  const deleted = await prisma.address.deleteMany({ where: { id, userId: user.id } });
  if (deleted.count === 0) fail('Address not found.');

  revalidatePath('/account/addresses');
  redirect('/account/addresses');
}

export async function setDefaultAddress(formData: FormData) {
  const user = await requireAccountUser();
  const id = value(formData, 'id', 64);
  if (!id) fail('Address not found.');

  const address = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!address) fail('Address not found.');

  await prisma.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
  await prisma.address.update({ where: { id: address.id }, data: { isDefault: true } });

  revalidatePath('/account/addresses');
  redirect('/account/addresses');
}
