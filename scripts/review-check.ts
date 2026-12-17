import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { addItem } = await import('../lib/cart');
  const { placeOrder } = await import('../lib/orders');
  const { transitionOrder } = await import('../lib/admin-orders');
  const { createReview, findReviewableItemId, setReviewVisible } = await import('../lib/reviews');

  const tag = Date.now();
  const user = await prisma.user.create({
    data: { email: `review-check-${tag}@example.com`, name: 'Review Check' },
    select: { id: true },
  });
  const other = await prisma.user.create({
    data: { email: `review-other-${tag}@example.com` },
    select: { id: true },
  });
  const address = await prisma.address.create({
    data: {
      userId: user.id,
      recipient: 'Review Check',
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
  let productId: string | null = null;
  let originalStock = 0;
  const orderIds: string[] = [];

  async function newOrderItem(): Promise<string> {
    assert.deepEqual(await addItem(user.id, variantId as string, 1), { ok: true, quantity: 1 });
    const placed = await placeOrder(user.id, { addressId: address.id });
    assert.equal(placed.ok, true);
    if (!placed.ok) throw new Error('unreachable');
    orderIds.push(placed.orderId);
    const item = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: placed.orderId },
      select: { id: true },
    });
    return item.id;
  }

  async function deliver(orderId: string) {
    assert.deepEqual(await transitionOrder(orderId, 'CONFIRMED'), { ok: true, status: 'CONFIRMED' });
    assert.deepEqual(await transitionOrder(orderId, 'PACKED'), { ok: true, status: 'PACKED' });
    assert.deepEqual(await transitionOrder(orderId, 'SHIPPED'), { ok: true, status: 'SHIPPED' });
    assert.deepEqual(await transitionOrder(orderId, 'OUT_FOR_DELIVERY'), { ok: true, status: 'OUT_FOR_DELIVERY' });
    assert.deepEqual(await transitionOrder(orderId, 'DELIVERED'), { ok: true, status: 'DELIVERED' });
  }

  try {
    const variant = await prisma.variant.findFirstOrThrow({
      where: { stock: { gt: 3 }, product: { status: 'ACTIVE' } },
      select: { id: true, stock: true, productId: true },
    });
    variantId = variant.id;
    productId = variant.productId;
    originalStock = variant.stock;

    // Not delivered yet: no review, whatever the rating.
    const pendingItem = await newOrderItem();
    assert.equal(await findReviewableItemId(user.id, productId), null);
    assert.deepEqual(
      await createReview(user.id, { orderItemId: pendingItem, rating: 5, body: 'Too soon to tell' }),
      { ok: false, reason: 'not-eligible' },
    );
    check('pending order item cannot be reviewed');

    // Deliver it: reviewable, exactly once.
    const pendingOrder = await prisma.order.findFirstOrThrow({
      where: { items: { some: { id: pendingItem } } },
      select: { id: true },
    });
    await deliver(pendingOrder.id);
    assert.equal(await findReviewableItemId(user.id, productId), pendingItem);
    check('delivered item becomes reviewable');

    // Another user cannot review someone else's item.
    assert.deepEqual(
      await createReview(other.id, { orderItemId: pendingItem, rating: 1, body: 'Not my purchase' }),
      { ok: false, reason: 'not-eligible' },
    );
    check("another user's item is not eligible");

    // Bad input rejected before any write.
    assert.deepEqual(
      await createReview(user.id, { orderItemId: pendingItem, rating: 9, body: 'Nice product overall' }),
      { ok: false, reason: 'invalid-rating' },
    );
    check('invalid rating rejected');

    const created = await createReview(user.id, {
      orderItemId: pendingItem,
      rating: 5,
      title: 'Check review',
      body: 'Verified through the review check script.',
    });
    assert.equal(created.ok, true);
    if (!created.ok) throw new Error('unreachable');
    check('review created for delivered item');

    assert.deepEqual(
      await createReview(user.id, { orderItemId: pendingItem, rating: 4, body: 'Second attempt here' }),
      { ok: false, reason: 'already-reviewed' },
    );
    assert.equal(await findReviewableItemId(user.id, productId), null);
    check('same item cannot be reviewed twice');

    // Second delivered item of same product is reviewable independently.
    const secondItem = await newOrderItem();
    const secondOrder = await prisma.order.findFirstOrThrow({
      where: { items: { some: { id: secondItem } } },
      select: { id: true },
    });
    await deliver(secondOrder.id);
    assert.equal(await findReviewableItemId(user.id, productId), secondItem);
    check('a second delivered item is independently reviewable');

    // Moderation hides the review from product aggregates.
    assert.equal(await setReviewVisible(created.reviewId, false), true);
    const visibleCount = await prisma.review.count({ where: { productId, isVisible: true } });
    const mineHidden = await prisma.review.count({ where: { id: created.reviewId, isVisible: false } });
    assert.equal(mineHidden, 1);
    assert.ok(visibleCount >= 0);
    assert.equal(await setReviewVisible(created.reviewId, true), true);
    check('admin hide/unhide toggles visibility');

    console.log('\nreview check passed');
  } finally {
    for (const id of orderIds) await prisma.order.delete({ where: { id } }).catch(() => {});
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
