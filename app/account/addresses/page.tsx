import type { Metadata } from 'next';
import { requireAccountUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { addAddress, deleteAddress, setDefaultAddress } from './actions';

export const metadata: Metadata = {
  title: 'Addresses',
  robots: { index: false, follow: false },
};

const ZONE_LABEL = {
  INSIDE_DHAKA: 'Inside Dhaka',
  OUTSIDE_DHAKA: 'Outside Dhaka',
} as const;

export default async function AddressesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await requireAccountUser();
  const { error } = await searchParams;
  const addresses = await prisma.address.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <section>
        <h2 className="font-bold">Saved addresses</h2>
        {error && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </p>
        )}

        {addresses.length === 0 ? (
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
            No saved addresses yet. Add one to speed up checkout.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {addresses.map((address) => (
              <li
                key={address.id}
                className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">
                      {address.recipient}
                      {address.isDefault && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                          Default
                        </span>
                      )}
                    </p>
                    <p className="text-gray-600 dark:text-gray-400">{address.phone}</p>
                    <p className="mt-1">
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ''}
                    </p>
                    <p>
                      {address.area ? `${address.area}, ` : ''}
                      {address.city}
                      {address.postalCode ? ` ${address.postalCode}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {ZONE_LABEL[address.zone]}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  {!address.isDefault && (
                    <form action={setDefaultAddress}>
                      <input type="hidden" name="id" value={address.id} />
                      <button
                        type="submit"
                        className="rounded-lg border border-gray-300 dark:border-slate-700 px-3 py-1 text-xs font-semibold hover:border-amber-400"
                      >
                        Set default
                      </button>
                    </form>
                  )}
                  <form action={deleteAddress}>
                    <input type="hidden" name="id" value={address.id} />
                    <button
                      type="submit"
                      className="rounded-lg border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 hover:border-red-400 dark:border-red-900 dark:text-red-400"
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-gray-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="font-bold">Add an address</h2>
        <form action={addAddress} className="mt-3 grid gap-3 text-sm">
          <label className="grid gap-1">
            <span className="font-medium">Recipient</span>
            <input
              name="recipient"
              required
              maxLength={120}
              className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
          </label>
          <label className="grid gap-1">
            <span className="font-medium">Phone</span>
            <input
              name="phone"
              required
              inputMode="tel"
              maxLength={20}
              className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
          </label>
          <label className="grid gap-1">
            <span className="font-medium">Address line 1</span>
            <input
              name="line1"
              required
              maxLength={200}
              className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
          </label>
          <label className="grid gap-1">
            <span className="font-medium">Address line 2 (optional)</span>
            <input
              name="line2"
              maxLength={200}
              className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1">
              <span className="font-medium">City</span>
              <input
                name="city"
                required
                maxLength={100}
                className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
            </label>
            <label className="grid gap-1">
              <span className="font-medium">Area (optional)</span>
              <input
                name="area"
                maxLength={100}
                className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1">
              <span className="font-medium">Postal code (optional)</span>
              <input
                name="postalCode"
                maxLength={20}
                className="rounded-lg border border-gray-300 dark:border-slate-700 bg-transparent px-3 py-2"
              />
            </label>
            <label className="grid gap-1">
              <span className="font-medium">Delivery zone</span>
              <select
                name="zone"
                required
                defaultValue="INSIDE_DHAKA"
                className="rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
              >
                <option value="INSIDE_DHAKA">Inside Dhaka</option>
                <option value="OUTSIDE_DHAKA">Outside Dhaka</option>
              </select>
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="isDefault" />
            <span>Make this my default address</span>
          </label>
          <button
            type="submit"
            className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 hover:bg-amber-300"
          >
            Save address
          </button>
        </form>
      </section>
    </div>
  );
}
