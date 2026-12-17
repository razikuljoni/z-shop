import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { editAddressAction } from '../../actions';
import { AddressFormFields } from '@/components/store/AddressFormFields';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Edit address',
  robots: { index: false, follow: false },
};

export default async function EditAddressPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAccountUser('/account/addresses');
  const { id } = await params;
  const address = await prisma.address.findFirst({ where: { id, userId: user.id } });
  if (!address) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/account/addresses" className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> Saved addresses
      </Link>
      <h2 className="mt-3 text-lg font-semibold text-ink">Edit address</h2>
      <form action={editAddressAction} className="mt-4 grid gap-4 rounded-2xl border border-line bg-card p-5 shadow-soft">
        <input type="hidden" name="id" value={address.id} />
        <AddressFormFields
          defaults={{
            label: address.label,
            recipient: address.recipient,
            phone: address.phone,
            line1: address.line1,
            line2: address.line2,
            city: address.city,
            area: address.area,
            postalCode: address.postalCode,
            isDefault: address.isDefault,
          }}
          submitLabel="Save changes"
        />
      </form>
    </div>
  );
}
