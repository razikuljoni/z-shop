'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { validateAddressInput, type AddressValues } from '@/lib/address-input';

function value(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

function fail(message: string): never {
  redirect(`/account/addresses?error=${encodeURIComponent(message)}`);
}

function parseAddress(formData: FormData): AddressValues {
  const result = validateAddressInput({
    label: value(formData, 'label', 40),
    recipient: value(formData, 'recipient', 120),
    phone: value(formData, 'phone', 24),
    line1: value(formData, 'line1', 200),
    line2: value(formData, 'line2', 200),
    city: value(formData, 'city', 80),
    area: value(formData, 'area', 100),
    postalCode: value(formData, 'postalCode', 20),
  });
  if (!result.ok) fail(result.message);
  return result.value;
}

export async function addAddress(formData: FormData) {
  const user = await requireAccountUser('/account/addresses');
  const data = parseAddress(formData);
  const existing = await prisma.address.count({ where: { userId: user.id } });
  const makeDefault = formData.get('isDefault') === 'on' || existing === 0;

  await prisma.$transaction(async (tx) => {
    if (makeDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    await tx.address.create({ data: { ...data, userId: user.id, isDefault: makeDefault } });
  });

  revalidatePath('/account/addresses');
  revalidatePath('/', 'layout');
  redirect('/account/addresses?saved=address');
}

export async function editAddressAction(formData: FormData) {
  const user = await requireAccountUser('/account/addresses');
  const id = value(formData, 'id', 64);
  if (!id) fail('Address not found.');
  const existing = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) fail('Address not found.');
  const data = parseAddress(formData);
  const makeDefault = formData.get('isDefault') === 'on';

  await prisma.$transaction(async (tx) => {
    if (makeDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    await tx.address.update({ where: { id: id as string }, data: { ...data, isDefault: makeDefault || existing.isDefault } });
    if (existing.isDefault && !makeDefault) {
      const next = await tx.address.findFirst({
        where: { userId: user.id, id: { not: id as string } },
        orderBy: { createdAt: 'asc' },
      });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });

  revalidatePath('/account/addresses');
  revalidatePath('/', 'layout');
  redirect('/account/addresses?saved=address');
}

export async function deleteAddress(formData: FormData) {
  const user = await requireAccountUser('/account/addresses');
  const id = value(formData, 'id', 64);
  if (!id) fail('Address not found.');

  await prisma.$transaction(async (tx) => {
    const address = await tx.address.findFirst({ where: { id, userId: user.id } });
    if (!address) return;
    await tx.address.delete({ where: { id: address.id } });
    if (address.isDefault) {
      const next = await tx.address.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: 'asc' },
      });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });

  revalidatePath('/account/addresses');
  revalidatePath('/', 'layout');
  redirect('/account/addresses');
}

export async function setDefaultAddress(formData: FormData) {
  const user = await requireAccountUser('/account/addresses');
  const id = value(formData, 'id', 64);
  if (!id) fail('Address not found.');
  const address = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!address) fail('Address not found.');

  await prisma.$transaction(async (tx) => {
    await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    await tx.address.update({ where: { id: address.id }, data: { isDefault: true } });
  });

  revalidatePath('/account/addresses');
  redirect('/account/addresses');
}
