import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { addItem } = await import('../lib/cart');
  const { placeOrder } = await import('../lib/orders');
  const { transitionOrder } = await import('../lib/admin-orders');

  const tag = Date.now();
  const user = await prisma.user.create({
    data: { email: `lifecycle-check-${tag}@example.com` },
    select: { id: true },
  });
  const coupon = await prisma.coupon.create({
    data: { code: `LIFE${tag}`, discountType: 'PERCENT', value: 10, minSubtotal: 0, isActive: true },
    select: { id: true },
  });
  const address = await prisma.address.create({
    data: {
      userId: user.id,
      recipient: 'Lifecycle Check',
      phone: '01700000000',
      line1: 'House 1, Road 2',
      city: 'Dhaka',
      zone: 'INSIDE_DHAKA',
      isDefault: true,
    },
    select: { id: true },
  });

  let step = 0;
  const check = (label: string) => console.log(`${++step}. ${label}`);
  let variantId: string | null = null;
  let originalStock = 0;
  const orderIds: string[] = [];

  const stock = async () =>
    prisma.variant.findUniqueOrThrow({ where: { id: variantId as string }, select: { stock: true } }).then((v) => v.stock);
  const usedCount = async () =>
    prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id }, select: { usedCount: true } }).then((c) => c.usedCount);

  async function newOrder(): Promise<string> {
    assert.deepEqual(await addItem(user.id, variantId as string, 2), { ok: true, quantity: 2 });
    const placed = await placeOrder(user.id, { addressId: address.id, couponCode: `LIFE${tag}` });
    assert.equal(placed.ok, true);
    if (!placed.ok) throw new Error('unreachable');
    orderIds.push(placed.orderId);
    return placed.orderId;
  }

  try {
    const variant = await prisma.variant.findFirstOrThrow({
      where: { stock: { gt: 3 }, product: { status: 'ACTIVE' } },
      select: { id: true, stock: true },
    });
    variantId = variant.id;
    originalStock = variant.stock;

    // Order 1: confirm -> cancel restores stock and coupon exactly once.
    const o1 = await newOrder();
    assert.equal(await stock(), originalStock - 2);
    assert.equal(await usedCount(), 1);
    check('order placed: stock -2, coupon used 1');

    assert.deepEqual(await transitionOrder(o1, 'SHIPPED'), { ok: false, reason: 'invalid-transition' });
    check('PENDING -> SHIPPED rejected (no skipping)');

    assert.deepEqual(await transitionOrder(o1, 'CONFIRMED'), { ok: true, status: 'CONFIRMED' });
    check('PENDING -> CONFIRMED ok');

    assert.deepEqual(await transitionOrder(o1, 'CANCELLED'), { ok: true, status: 'CANCELLED' });
    assert.equal(await stock(), originalStock);
    assert.equal(await usedCount(), 0);
    check('CONFIRMED -> CANCELLED restores stock and releases coupon');

    assert.deepEqual(await transitionOrder(o1, 'CANCELLED'), { ok: false, reason: 'invalid-transition' });
    assert.equal(await stock(), originalStock);
    assert.equal(await usedCount(), 0);
    check('second cancel rejected, no double restore');

    // Order 2: full walk to delivery marks COD paid.
    const o2 = await newOrder();
    assert.deepEqual(await transitionOrder(o2, 'CONFIRMED'), { ok: true, status: 'CONFIRMED' });
    assert.deepEqual(await transitionOrder(o2, 'PACKED'), { ok: true, status: 'PACKED' });
    assert.deepEqual(await transitionOrder(o2, 'SHIPPED'), { ok: true, status: 'SHIPPED' });
    assert.deepEqual(await transitionOrder(o2, 'CANCELLED'), { ok: false, reason: 'invalid-transition' });
    check('cannot cancel once shipped');

    assert.deepEqual(await transitionOrder(o2, 'OUT_FOR_DELIVERY'), { ok: true, status: 'OUT_FOR_DELIVERY' });
    assert.deepEqual(await transitionOrder(o2, 'DELIVERED'), { ok: true, status: 'DELIVERED' });
    const delivered = await prisma.order.findUniqueOrThrow({
      where: { id: o2 },
      select: { paymentStatus: true },
    });
    assert.equal(delivered.paymentStatus, 'PAID');
    check('DELIVERED marks COD order PAID');

    assert.deepEqual(await transitionOrder(o2, 'CANCELLED'), { ok: false, reason: 'invalid-transition' });
    assert.deepEqual(await transitionOrder('nope', 'CONFIRMED'), { ok: false, reason: 'not-found' });
    check('terminal order rejects moves; unknown order is not-found');

    console.log('\norder lifecycle check passed');
  } finally {
    for (const id of orderIds) await prisma.order.delete({ where: { id } }).catch(() => {});
    if (variantId) {
      await prisma.variant.update({ where: { id: variantId }, data: { stock: originalStock } }).catch(() => {});
    }
    await prisma.coupon.delete({ where: { id: coupon.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
