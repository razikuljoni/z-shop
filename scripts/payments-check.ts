import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

// The check signs callbacks with a throwaway password; production code reads
// SSLCOMMERZ_STORE_PASSWORD from the same env var.
process.env.SSLCOMMERZ_STORE_ID = process.env.SSLCOMMERZ_STORE_ID || 'checkstore';
process.env.SSLCOMMERZ_STORE_PASSWORD = process.env.SSLCOMMERZ_STORE_PASSWORD || 'checksecret';

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { addItem } = await import('../lib/cart');
  const { placeOrder } = await import('../lib/orders');
  const { paisaToTakaString, processSslcommerzCallback, sslcommerzConfigured } = await import('../lib/payments');

  const tag = Date.now();
  const user = await prisma.user.create({
    data: { email: `pay-check-${tag}@example.com` },
    select: { id: true },
  });
  const address = await prisma.address.create({
    data: {
      userId: user.id, recipient: 'Pay Check', phone: '01700000000',
      line1: 'House 1, Road 2', city: 'Dhaka', zone: 'INSIDE_DHAKA', isDefault: true,
    },
    select: { id: true },
  });

  let step = 0;
  const check = (label: string) => console.log(`${++step}. ${label}`);
  let variantId: string | null = null;
  let originalStock = 0;
  let orderId: string | null = null;

  const signedForm = (fields: Record<string, string>) => {
    const keys = ['amount', 'currency', 'tran_id', 'val_id', 'status'];
    const pairs = keys.map((k) => `${k}=${fields[k]}`).join('&');
    const verify_sign = createHash('md5').update(`${process.env.SSLCOMMERZ_STORE_PASSWORD}&${pairs}`).digest('hex');
    return { ...fields, verify_sign_key: keys.join(','), verify_sign };
  };

  try {
    assert.equal(sslcommerzConfigured(), true);
    const variant = await prisma.variant.findFirstOrThrow({
      where: { stock: { gt: 2 }, product: { status: 'ACTIVE' } },
      select: { id: true, stock: true },
    });
    variantId = variant.id;
    originalStock = variant.stock;

    assert.deepEqual(await addItem(user.id, variant.id, 1), { ok: true, quantity: 1 });
    const placed = await placeOrder(user.id, { addressId: address.id, paymentMethod: 'SSLCOMMERZ' });
    assert.equal(placed.ok, true);
    if (!placed.ok) throw new Error('unreachable');
    orderId = placed.orderId;
    assert.equal(placed.tranId, placed.orderNumber);
    const pending = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { paymentStatus: true, total: true },
    });
    assert.equal(pending.paymentStatus, 'PENDING');
    check('SSLCommerz order placed PENDING with tranId = orderNumber');

    const amount = paisaToTakaString(pending.total);
    const stubValid = async () => ({ status: 'VALID', amount, currency: 'BDT', tranId: placed.orderNumber });

    // Tampered amount (signature no longer matches) must be rejected.
    const good = signedForm({ amount, currency: 'BDT', tran_id: placed.orderNumber, val_id: 'VAL1', status: 'VALID' });
    assert.deepEqual(await processSslcommerzCallback({ ...good, amount: '1.00' }, { validate: stubValid }), {
      ok: false, reason: 'bad-signature',
    });
    check('tampered callback rejected on signature');

    // Validator amount mismatch must be rejected.
    const wrongAmount = async () => ({ status: 'VALID', amount: '1.00', currency: 'BDT', tranId: placed.orderNumber });
    assert.deepEqual(await processSslcommerzCallback(good, { validate: wrongAmount }), {
      ok: false, reason: 'amount-mismatch',
    });
    check('gateway amount mismatch rejected');

    // Happy path + idempotent replay.
    assert.deepEqual(await processSslcommerzCallback(good, { validate: stubValid }), {
      ok: true, orderNumber: placed.orderNumber, outcome: 'paid',
    });
    const paid = await prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      select: { paymentStatus: true, valId: true, paidAt: true },
    });
    assert.equal(paid.paymentStatus, 'PAID');
    assert.equal(paid.valId, 'VAL1');
    assert.ok(paid.paidAt);
    check('VALID callback marks PAID with valId/paidAt');

    assert.deepEqual(await processSslcommerzCallback(good, { validate: stubValid }), {
      ok: true, orderNumber: placed.orderNumber, outcome: 'already-paid',
    });
    check('replayed VALID callback is idempotent');

    console.log('\npayments check passed');
  } finally {
    if (orderId) await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
    if (variantId) {
      await prisma.variant.update({ where: { id: variantId }, data: { stock: originalStock } }).catch(() => {});
    }
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
