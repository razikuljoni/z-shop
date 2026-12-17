import { BD_DISTRICTS, zoneForDistrict } from './bd-location';
import { normalizeBdPhone } from './validation';

export interface AddressValues {
  label: string | null;
  recipient: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  area: string | null;
  postalCode: string | null;
  zone: 'INSIDE_DHAKA' | 'OUTSIDE_DHAKA';
}

export interface AddressInputRaw {
  label?: string | null;
  recipient?: string | null;
  phone?: string | null;
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  area?: string | null;
  postalCode?: string | null;
}

function clean(value: string | null | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export type AddressValidation = { ok: true; value: AddressValues } | { ok: false; message: string };

/** Server-side shape validation for saved addresses; zone is always derived from the district. */
export function validateAddressInput(raw: AddressInputRaw): AddressValidation {
  const recipient = clean(raw.recipient, 120);
  const phone = normalizeBdPhone(clean(raw.phone, 24));
  const line1 = clean(raw.line1, 200);
  const city = clean(raw.city, 80);

  if (!recipient || !line1) return { ok: false, message: 'Fill recipient name and address.' };
  if (!phone) return { ok: false, message: 'Enter a valid Bangladeshi mobile number, e.g. 01712345678.' };
  if (!(BD_DISTRICTS as readonly string[]).includes(city)) return { ok: false, message: 'Select a valid district.' };

  return {
    ok: true,
    value: {
      label: clean(raw.label, 40) || null,
      recipient,
      phone,
      line1,
      line2: clean(raw.line2, 200) || null,
      city,
      area: clean(raw.area, 100) || null,
      postalCode: clean(raw.postalCode, 20) || null,
      zone: zoneForDistrict(city),
    },
  };
}
