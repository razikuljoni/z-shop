'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { clerkClient } from '@clerk/nextjs/server';
import { requireAccountUser } from '@/lib/auth';
import { clerkConfigured } from '@/lib/clerk-config';
import { prisma } from '@/lib/prisma';
import { normalizeBdPhone } from '@/lib/validation';

function text(formData: FormData, key: string, max = 200): string {
  const raw = formData.get(key);
  return typeof raw === 'string' ? raw.trim().slice(0, max) : '';
}

export async function updateProfileAction(formData: FormData) {
  const user = await requireAccountUser('/account/settings');
  const name = text(formData, 'name', 80).replace(/\s+/g, ' ');
  const rawPhone = text(formData, 'phone', 24);

  if (name.length < 2) {
    redirect(`/account/settings?error=${encodeURIComponent('Enter your full name (at least 2 characters).')}`);
  }
  const phone = rawPhone ? normalizeBdPhone(rawPhone) : null;
  if (rawPhone && !phone) {
    redirect(`/account/settings?error=${encodeURIComponent('Enter a valid Bangladeshi mobile number, e.g. 01712345678.')}`);
  }

  if (user.clerkId && clerkConfigured()) {
    try {
      const [firstName, ...rest] = name.split(' ');
      const client = await clerkClient();
      await client.users.updateUser(user.clerkId, {
        firstName,
        lastName: rest.join(' '),
      });
    } catch {
      redirect(`/account/settings?error=${encodeURIComponent('Could not update your sign-in name right now. Please try again.')}`);
    }
  }

  await prisma.user.update({ where: { id: user.id }, data: { name, phone } });
  revalidatePath('/', 'layout');
  redirect('/account/settings?saved=profile');
}

export async function updateNotificationsAction(formData: FormData) {
  const user = await requireAccountUser('/account/settings');
  const notifyOrderUpdates = formData.get('notifyOrderUpdates') === 'on';
  await prisma.user.update({ where: { id: user.id }, data: { notifyOrderUpdates } });
  revalidatePath('/account/settings');
  redirect('/account/settings?saved=notifications');
}
