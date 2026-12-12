import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { addItem, countCartItems, loadCart, removeItem, setQuantity } = await import('../lib/cart');

  const email = `cart-check-${Date.now()}@example.com`;
  const user = await prisma.user.create({ data: { email }, select: { id: true } });
  let step = 0;
  const check = (label: string) => console.log(`${++step}. ${label}`);

  try {
    const variant = await prisma.variant.findFirstOrThrow({
      where: { stock: { gt: 2 }, product: { status: 'ACTIVE' } },
      select: {
        id: true,
        stock: true,
        priceDelta: true,
        product: { select: { basePrice: true } },
      },
    });
    const price = variant.product.basePrice + variant.priceDelta;

    assert.deepEqual(await addItem(user.id, variant.id, 3), { ok: true, quantity: 3 });
    check(`add 3 -> quantity 3 (stock ${variant.stock})`);

    assert.deepEqual(await addItem(user.id, variant.id, 2), { ok: true, quantity: 5 });
    check('add 2 more merges into one line -> quantity 5');

    const cart = await loadCart(user.id);
    assert.equal(cart.lines.length, 1);
    assert.equal(cart.itemCount, 5);
    assert.equal(cart.lines[0].unitPrice, price);
    assert.equal(cart.lines[0].total, price * 5);
    assert.equal(cart.subtotal, price * 5);
    assert.equal(cart.hasIssues, false);
    assert.equal(await countCartItems(user.id), 5);
    check(`price recomputed server-side: ${price} x 5 = ${cart.subtotal}`);

    const overStock = await setQuantity(user.id, cart.lines[0].id, 999);
    assert.deepEqual(overStock, { ok: true, quantity: Math.min(variant.stock, 10) });
    check(`set 999 clamps to ${Math.min(variant.stock, 10)} (stock ${variant.stock})`);

    assert.deepEqual(await setQuantity(user.id, cart.lines[0].id, 0), { ok: true, quantity: 0 });
    assert.equal((await loadCart(user.id)).lines.length, 0);
    check('set 0 removes the line');

    assert.deepEqual(await addItem(user.id, 'not-a-variant', 1), {
      ok: false,
      reason: 'unavailable',
    });
    check('unknown variant is rejected');

    const noStock = await prisma.variant.findFirst({
      where: { stock: 0, product: { status: 'ACTIVE' } },
      select: { id: true },
    });
    if (noStock) {
      assert.deepEqual(await addItem(user.id, noStock.id, 1), { ok: false, reason: 'out-of-stock' });
      check('sold-out variant is rejected');
    } else {
      await prisma.variant.update({ where: { id: variant.id }, data: { stock: 0 } });
      try {
        assert.deepEqual(await addItem(user.id, variant.id, 1), {
          ok: false,
          reason: 'out-of-stock',
        });
        check('sold-out variant is rejected (stock temporarily 0)');
      } finally {
        await prisma.variant.update({ where: { id: variant.id }, data: { stock: variant.stock } });
      }
    }

    assert.equal((await addItem(user.id, variant.id, 1)).ok, true);
    const itemId = (await loadCart(user.id)).lines[0].id;
    const stranger = await prisma.user.create({
      data: { email: `cart-check-other-${Date.now()}@example.com` },
      select: { id: true },
    });
    assert.equal(await removeItem(stranger.id, itemId), false);
    assert.equal((await loadCart(user.id)).lines.length, 1);
    await prisma.user.delete({ where: { id: stranger.id } });
    check('another user cannot remove the line');

    assert.equal(await removeItem(user.id, itemId), true);
    check('owner can remove the line');

    console.log('\ncart check passed');
  } finally {
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
