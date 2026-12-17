import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { addItem } = await import('../lib/cart');
  const { placeOrder } = await import('../lib/orders');
  const { transitionOrder } = await import('../lib/admin-orders');
  const { requestReturn, approveReturn, rejectReturn } = await import('../lib/returns');

  const tag = Date.now();
  const user = await prisma.user.create({
    data: { email: `return-check-${tag}@example.com` },
    select: { id: true },
  });
  const other = await prisma.user.create({
    data: { email: `return-other-${tag}@example.com` },
    select: { id: true },
  });
  const address = await prisma.address.create({
    data: {
      userId: user.id,
      recipient: 'Return Check',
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
  let orderId: string | null = null;

  const stock = async () =>
    prisma.variant.findUniqueOrThrow({ where: { id: variantId as string }, select: { stock: true } }).then((v) => v.stock);

  try {
    const variant = await prisma.variant.findFirstOrThrow({
      where: { stock: { gt: 3 }, product: { status: 'ACTIVE' } },
      select: { id: true, stock: true },
    });
    variantId = variant.id;
    originalStock = variant.stock;

    assert.deepEqual(await addItem(user.id, variant.id, 2), { ok: true, quantity: 2 });
    const placed = await placeOrder(user.id, { addressId: address.id });
    assert.equal(placed.ok, true);
    if (!placed.ok) throw new Error('unreachable');
    orderId = placed.orderId;
    assert.equal(await stock(), originalStock - 2);
    check('order placed, stock -2');

    // Not delivered yet.
    assert.deepEqual(await requestReturn(user.id, orderId, 'Changed my mind'), { ok: false, reason: 'not-eligible' });
    check('pending order cannot be returned');

    await transitionOrder(orderId, 'CONFIRMED');
    await transitionOrder(orderId, 'PACKED');
    await transitionOrder(orderId, 'SHIPPED');
    await transitionOrder(orderId, 'OUT_FOR_DELIVERY');
    await transitionOrder(orderId, 'DELIVERED');
    check('order delivered (COD PAID)');

    // Other user's order + bad reason.
    assert.deepEqual(await requestReturn(other.id, orderId, 'Not my order at all'), { ok: false, reason: 'not-eligible' });
    assert.deepEqual(await requestReturn(user.id, orderId, 'x'), { ok: false, reason: 'invalid-reason' });
    check('cross-user and short-reason requests rejected');

    const first = await requestReturn(user.id, orderId, 'Item arrived damaged');
    assert.equal(first.ok, true);
    if (!first.ok) throw new Error('unreachable');
    assert.deepEqual(await requestReturn(user.id, orderId, 'Second request here'), { ok: false, reason: 'already-pending' });
    check('return requested once; duplicate pending rejected');

    // Reject: order stays delivered, customer may ask again.
    assert.deepEqual(await rejectReturn(first.returnId, 'Needs photos'), { ok: true, returnId: first.returnId });
    const afterReject = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true, paymentStatus: true } });
    assert.equal(afterReject.status, 'DELIVERED');
    assert.equal(afterReject.paymentStatus, 'PAID');
    assert.deepEqual(await rejectReturn(first.returnId), { ok: false, reason: 'invalid-state' });
    check('rejection keeps order DELIVERED/PAID and cannot repeat');

    const second = await requestReturn(user.id, orderId, 'Item arrived damaged, photos attached');
    assert.equal(second.ok, true);
    if (!second.ok) throw new Error('unreachable');

    assert.deepEqual(await approveReturn(second.returnId), { ok: true, returnId: second.returnId });
    const afterApprove = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true, paymentStatus: true } });
    assert.equal(afterApprove.status, 'RETURNED');
    assert.equal(afterApprove.paymentStatus, 'REFUNDED');
    assert.equal(await stock(), originalStock);
    check('approval -> RETURNED + REFUNDED + stock restored');

    assert.deepEqual(await approveReturn(second.returnId), { ok: false, reason: 'invalid-state' });
    assert.equal(await stock(), originalStock);
    assert.deepEqual(await requestReturn(user.id, orderId, 'Again please'), { ok: false, reason: 'not-eligible' });
    check('returned order cannot be returned or approved again');

    console.log('\nreturn check passed');
  } finally {
    if (orderId) await prisma.order.delete({ where: { id: orderId } }).catch(() => {});
    if (variantId) {
      await prisma.variant.update({ where: { id: variantId }, data: { stock: originalStock } }).catch(() => {});
    }
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: other.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
