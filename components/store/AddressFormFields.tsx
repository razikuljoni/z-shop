import { BD_DISTRICTS } from '@/lib/bd-location';
import { Field, Input, Select } from '@/components/ui/input';

export interface AddressDefaults {
  label?: string | null;
  recipient: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  area?: string | null;
  postalCode?: string | null;
  isDefault?: boolean;
}

/** Shared address form fields; delivery zone is derived server-side from the district. */
export function AddressFormFields({
  defaults,
  submitLabel,
}: {
  defaults?: AddressDefaults;
  submitLabel: string;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Recipient name" htmlFor="addr-recipient">
          <Input id="addr-recipient" name="recipient" required maxLength={120} defaultValue={defaults?.recipient ?? ''} autoComplete="name" />
        </Field>
        <Field label="Phone" htmlFor="addr-phone" hint="Bangladeshi mobile number, e.g. 01712345678.">
          <Input id="addr-phone" name="phone" required type="tel" inputMode="tel" maxLength={24} defaultValue={defaults?.phone ?? ''} autoComplete="tel" />
        </Field>
      </div>
      <Field label="Label" htmlFor="addr-label" optional hint="e.g. Home or Office">
        <Input id="addr-label" name="label" maxLength={40} defaultValue={defaults?.label ?? ''} />
      </Field>
      <Field label="Address line" htmlFor="addr-line1">
        <Input id="addr-line1" name="line1" required maxLength={200} defaultValue={defaults?.line1 ?? ''} autoComplete="address-line1" />
      </Field>
      <Field label="Road / landmark" htmlFor="addr-line2" optional>
        <Input id="addr-line2" name="line2" maxLength={200} defaultValue={defaults?.line2 ?? ''} autoComplete="address-line2" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="District" htmlFor="addr-city" hint="Delivery zone is set from your district.">
          <Select id="addr-city" name="city" required defaultValue={defaults?.city ?? 'Dhaka'} autoComplete="address-level1">
            {BD_DISTRICTS.map((district) => (
              <option key={district} value={district}>{district}</option>
            ))}
          </Select>
        </Field>
        <Field label="Area / thana" htmlFor="addr-area" optional>
          <Input id="addr-area" name="area" maxLength={100} defaultValue={defaults?.area ?? ''} autoComplete="address-level2" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Postal code" htmlFor="addr-postal" optional>
          <Input id="addr-postal" name="postalCode" maxLength={20} inputMode="numeric" defaultValue={defaults?.postalCode ?? ''} autoComplete="postal-code" />
        </Field>
      </div>
      <label className="flex h-11 items-center gap-2 text-sm text-body">
        <input
          type="checkbox"
          name="isDefault"
          defaultChecked={defaults?.isDefault}
          className="h-5 w-5 rounded border-line-strong accent-primary"
        />
        Make this my default address
      </label>
      <button
        type="submit"
        className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover sm:h-13"
      >
        {submitLabel}
      </button>
    </>
  );
}
