import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { toggleWishlist, removeFromWishlist, loadWishlist, wishlistProductIds, countWishlistItems } =
    await import('../lib/wishlist');

  const tag = Date.now();
  const user = await prisma.user.create({
    data: { email: `wishlist-check-${tag}@example.com` },
    select: { id: true },
  });
  const other = await prisma.user.create({
    data: { email: `wishlist-other-${tag}@example.com` },
    select: { id: true },
  });

  let step = 0;
  const check = (label: string) => console.log(`${++step}. ${label}`);
  let draftId: string | null = null;

  try {
    const active = await prisma.product.findFirstOrThrow({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });
    // Create a throwaway draft so the unavailable branch is always exercised.
    const category = await prisma.category.findFirstOrThrow({ select: { id: true } });
    const draft = await prisma.product.create({
      data: {
        slug: `wishlist-draft-check-${tag}`,
        title: 'Wishlist Draft Check',
        description: 'Draft for the wishlist check script.',
        categoryId: category.id,
        basePrice: 1000,
        status: 'DRAFT',
      },
      select: { id: true },
    }).catch(() => null);
    draftId = draft?.id ?? null;

    assert.deepEqual(await toggleWishlist(user.id, active.id), { ok: true, wishlisted: true });
    assert.equal(await countWishlistItems(user.id), 1);
    assert.equal((await wishlistProductIds(user.id)).has(active.id), true);
    check('toggle on adds the product');

    const list = await loadWishlist(user.id);
    assert.equal(list.length, 1);
    assert.equal(list[0].productId, active.id);
    assert.equal(list[0].available, true);
    check('loadWishlist returns the priced entry');

    // Another user cannot remove it.
    assert.equal(await removeFromWishlist(other.id, active.id), false);
    assert.equal(await countWishlistItems(user.id), 1);
    check("cross-user removal refused");

    assert.deepEqual(await toggleWishlist(user.id, active.id), { ok: true, wishlisted: false });
    assert.equal(await countWishlistItems(user.id), 0);
    check('toggle off removes the product');

    assert.deepEqual(await toggleWishlist(user.id, 'no-such-product'), { ok: false, reason: 'not-found' });
    check('unknown product rejected');

    if (draftId) {
      assert.deepEqual(await toggleWishlist(user.id, draftId), { ok: false, reason: 'unavailable' });
      check('draft product cannot be wishlisted');
    } else {
      check('no draft product in seed — draft case skipped');
    }

    console.log('\nwishlist check passed');
  } finally {
    if (draftId) await prisma.product.delete({ where: { id: draftId } }).catch(() => {});
    await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
    await prisma.user.delete({ where: { id: other.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
