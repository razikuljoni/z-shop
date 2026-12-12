import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { addItem, loadCart } = await import('../lib/cart');
  const { placeOrder } = await import('../lib/orders');
  const { deliveryCharge } = await import('../lib/checkout-pricing');

  const tag = Date.now();
  const email = `checkout-check-${tag}@example.com`;
  const user = await prisma.user.create({ data: { email }, select: { id: true } });
  const couponCode = `CHECK${tag}`;
  const coupon = await prisma.coupon.create({
    data: {
      code: couponCode,
      discountType: 'PERCENT',
      value: 10,
      minSubtotal: 0,
      isActive: true,
    },
    select: { id: true },
  });
  const address = await prisma.address.create({
    data: {
      userId: user.id,
      recipient: 'Check User',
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
  let placedOrderId: string | null = null;

  try {
    const variant = await prisma.variant.findFirstOrThrow({
      where: { stock: { gt: 3 }, product: { status: 'ACTIVE' } },
      select: { id: true, stock: true, priceDelta: true, product: { select: { basePrice: true } } },
    });
    variantId = variant.id;
    originalStock = variant.stock;
    const price = variant.product.basePrice + variant.priceDelta;

    assert.deepEqual(await addItem(user.id, variant.id, 2), { ok: true, quantity: 2 });
    check('add 2 to cart');

    // Invalid coupon must fail without touching stock or cart.
    const bad = await placeOrder(user.id, { addressId: address.id, couponCode: 'NOPE' });
    assert.deepEqual(bad, { ok: false, reason: 'invalid-coupon' });
    assert.equal((await loadCart(user.id)).itemCount, 2);
    assert.equal((await prisma.variant.findUniqueOrThrow({ where: { id: variant.id }, select: { stock: true } })).stock, originalStock);
    check('invalid coupon rejected, cart and stock untouched');

    // Over-stock at order time must fail (stock drops after add).
    await prisma.variant.update({ where: { id: variant.id }, data: { stock: 1 } });
    const over = await placeOrder(user.id, { addressId: address.id });
    assert.deepEqual(over, { ok: false, reason: 'cart-has-issues' });
    await prisma.variant.update({ where: { id: variant.id }, data: { stock: originalStock } });
    check('over-stock at checkout rejected');

    // Happy path with coupon.
    const result = await placeOrder(user.id, {
      addressId: address.id,
      couponCode: couponCode.toLowerCase(),
      note: 'check order',
    });
    assert.equal(result.ok, true);
    if (!result.ok) throw new Error('unreachable');
    placedOrderId = result.orderId;
    assert.match(result.orderNumber, /^ZS-\d{8}-/);

    const subtotal = price * 2;
    const discount = Math.round(subtotal * 0.1);
    const expectedTotal = subtotal - discount + deliveryCharge('INSIDE_DHAKA');
    assert.equal(result.total, expectedTotal);
    check(`order ${result.orderNumber} total ${expectedTotal} = ${subtotal} - ${discount} + ${deliveryCharge('INSIDE_DHAKA')}`);

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: result.orderId },
      include: { items: true },
    });
    assert.equal(order.status, 'PENDING_CONFIRMATION');
    assert.equal(order.paymentMethod, 'COD');
    assert.equal(order.paymentStatus, 'UNPAID');
    assert.equal(order.couponCode, couponCode);
    assert.equal(order.shippingCity, 'Dhaka');
    assert.equal(order.items.length, 1);
    assert.equal(order.items[0].unitPrice, price);
    assert.equal(order.items[0].lineTotal, subtotal);
    check('order snapshots lines, coupon, and shipping');

    assert.equal(
      (await prisma.variant.findUniqueOrThrow({ where: { id: variant.id }, select: { stock: true } })).stock,
      originalStock - 2,
    );
    assert.equal(
      (await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id }, select: { usedCount: true } })).usedCount,
      1,
    );
    check('stock decremented by 2, coupon usedCount incremented');

    assert.equal((await loadCart(user.id)).lines.length, 0);
    check('cart cleared after order');

    const again = await placeOrder(user.id, { addressId: address.id });
    assert.deepEqual(again, { ok: false, reason: 'empty-cart' });
    check('second placeOrder on empty cart rejected');

    console.log('\ncheckout check passed');
  } finally {
    if (placedOrderId) await prisma.order.delete({ where: { id: placedOrderId } }).catch(() => {});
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
