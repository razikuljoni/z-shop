import { prisma } from './prisma';
import { toPaisa } from './money';
import type { DeliveryZone } from '../prisma/generated/client';

export interface DeliveryFees {
  INSIDE_DHAKA: number;
  OUTSIDE_DHAKA: number;
}

export interface StoreSettingsValues {
  storeName: string;
  supportPhone: string;
  supportEmail: string;
  supportHours: string;
  insideDhakaFee: number;
  outsideDhakaFee: number;
  codEnabled: boolean;
  sslcommerzEnabled: boolean;
}

export const DEFAULT_SETTINGS: StoreSettingsValues = {
  storeName: 'Z Shop',
  supportPhone: '',
  supportEmail: '',
  supportHours: '',
  insideDhakaFee: toPaisa(60),
  outsideDhakaFee: toPaisa(120),
  codEnabled: true,
  sslcommerzEnabled: false,
};

export function feesFromSettings(settings: Pick<StoreSettingsValues, 'insideDhakaFee' | 'outsideDhakaFee'>): DeliveryFees {
  return {
    INSIDE_DHAKA: settings.insideDhakaFee,
    OUTSIDE_DHAKA: settings.outsideDhakaFee,
  };
}

export function feeForZone(zone: DeliveryZone, fees: DeliveryFees = feesFromSettings(DEFAULT_SETTINGS)): number {
  return zone === 'INSIDE_DHAKA' ? fees.INSIDE_DHAKA : fees.OUTSIDE_DHAKA;
}

/** Read the singleton settings row, falling back to defaults when it has not been created yet. */
export async function getStoreSettings(): Promise<StoreSettingsValues> {
  const row = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
  if (!row) return { ...DEFAULT_SETTINGS };
  return {
    storeName: row.storeName,
    supportPhone: row.supportPhone,
    supportEmail: row.supportEmail,
    supportHours: row.supportHours,
    insideDhakaFee: row.insideDhakaFee,
    outsideDhakaFee: row.outsideDhakaFee,
    codEnabled: row.codEnabled,
    sslcommerzEnabled: row.sslcommerzEnabled,
  };
}

export async function saveStoreSettings(values: StoreSettingsValues): Promise<void> {
  await prisma.storeSettings.upsert({
    where: { id: 'default' },
    update: values,
    create: { id: 'default', ...values },
  });
}
