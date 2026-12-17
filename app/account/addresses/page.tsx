import type { Metadata } from 'next';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { addAddress, deleteAddress, setDefaultAddress } from './actions';
import { AddressFormFields } from '@/components/store/AddressFormFields';
import { ConfirmSubmitButton } from '@/components/store/ConfirmSubmitButton';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Addresses',
  robots: { index: false, follow: false },
};

const ZONE_LABEL = { INSIDE_DHAKA: 'Inside Dhaka', OUTSIDE_DHAKA: 'Outside Dhaka' } as const;

export default async function AddressesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const user = await requireAccountUser('/account/addresses');
  const { error, saved } = await searchParams;
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
      <section>
        <h2 className="text-lg font-semibold text-ink">Saved addresses</h2>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
            {error}
          </p>
        )}
        {saved === 'address' && (
          <p role="status" className="mt-3 rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">
            Address saved.
          </p>
        )}

        {addresses.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line-strong bg-card p-8 text-center text-sm text-muted">
            <p className="font-medium text-ink">No saved addresses yet.</p>
            <p className="mt-1">Add an address to make checkout faster.</p>
          </div>
        ) : (
          <ul className="mt-4 space-y-4">
            {addresses.map((address) => (
              <li key={address.id} className="rounded-2xl border border-line bg-card p-5 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="text-sm text-body">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {address.label ? `${address.label} · ` : ''}{address.recipient}
                      {address.isDefault && <Badge variant="primary">Default</Badge>}
                    </p>
                    <p className="text-xs text-muted">{address.phone}</p>
                    <p className="mt-2">
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ''}
                    </p>
                    <p>
                      {address.area ? `${address.area}, ` : ''}
                      {address.city}
                      {address.postalCode ? ` ${address.postalCode}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-muted">{ZONE_LABEL[address.zone]}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/account/addresses/${address.id}/edit`}
                    className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                  >
                    <Pencil size={15} aria-hidden="true" /> Edit
                  </Link>
                  {!address.isDefault && (
                    <form action={setDefaultAddress}>
                      <input type="hidden" name="id" value={address.id} />
                      <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
                        Set default
                      </button>
                    </form>
                  )}
                  <form action={deleteAddress}>
                    <input type="hidden" name="id" value={address.id} />
                    <ConfirmSubmitButton
                      confirmMessage="Delete this address? This cannot be undone."
                      className={buttonVariants({ variant: 'danger', size: 'sm' })}
                    >
                      Delete
                    </ConfirmSubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-card p-5 shadow-soft">
        <h2 className="text-lg font-semibold text-ink">Add an address</h2>
        <form action={addAddress} className="mt-4 grid gap-4">
          <AddressFormFields submitLabel="Save address" />
        </form>
      </section>
    </div>
  );
}
