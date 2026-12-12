import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { prisma } = await import('../lib/prisma');
  const { createProduct, updateProduct, upsertVariant, deleteVariant } = await import('../lib/admin-products');
  const { createCoupon, setCouponActive, deleteCoupon } = await import('../lib/admin-coupons');
  const { toPaisa } = await import('../lib/money');

  const tag = Date.now();
  let step = 0;
  const check = (label: string) => console.log(`${++step}. ${label}`);
  let productId: string | null = null;
  let couponId: string | null = null;

  try {
    const category = await prisma.category.findFirstOrThrow({ select: { id: true } });
    const sku = `CHECK-${tag}`;

    const created = await createProduct(
      {
        title: `Catalog Check Product ${tag}`,
        brand: 'CheckBrand',
        description: 'Created by the admin catalog check script.',
        categoryId: category.id,
        basePrice: toPaisa(1000),
        compareAtPrice: toPaisa(1200),
        status: 'DRAFT',
        images: ['https://picsum.photos/seed/check/400'],
        features: ['checked'],
      },
      { name: 'Default', sku, priceDelta: toPaisa(100), stock: 7 },
    );
    assert.equal(created.ok, true);
    if (!created.ok) throw new Error('unreachable');
    productId = created.value.id;
    const slug = created.value.slug;
    assert.match(slug, /^catalog-check-product-/);
    check(`product created DRAFT with slug ${slug}`);

    // Storefront hides drafts.
    const draft = await prisma.product.findUniqueOrThrow({ where: { id: productId }, select: { status: true } });
    assert.equal(draft.status, 'DRAFT');
    check('new product starts hidden (DRAFT)');

    // Duplicate SKU rejected.
    const dupSku = await createProduct(
      {
        title: `Dup ${tag}`, brand: null, description: 'x', categoryId: category.id,
        basePrice: toPaisa(10), compareAtPrice: null, status: 'DRAFT', images: [], features: [],
      },
      { name: 'D', sku, priceDelta: 0, stock: 1 },
    );
    assert.deepEqual(dupSku, { ok: false, reason: 'sku-taken' });
    check('duplicate SKU rejected');

    // Update keeps slug stable.
    const updated = await updateProduct(productId, {
      title: `Renamed Check Product ${tag}`,
      brand: 'CheckBrand',
      description: 'Updated description.',
      categoryId: category.id,
      basePrice: toPaisa(900),
      compareAtPrice: null,
      status: 'ACTIVE',
      images: [],
      features: [],
    });
    assert.equal(updated.ok, true);
    const after = await prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { slug: true, basePrice: true, status: true },
    });
    assert.equal(after.slug, slug);
    assert.equal(after.basePrice, toPaisa(900));
    assert.equal(after.status, 'ACTIVE');
    check('update renames + reprices without changing slug');

    // Variant add/edit/delete.
    const added = await upsertVariant(productId, { name: 'Second', sku: `${sku}-2`, priceDelta: 0, stock: 3 });
    assert.equal(added.ok, true);
    if (!added.ok) throw new Error('unreachable');
    const edited = await upsertVariant(productId, { name: 'Second', sku: `${sku}-2`, priceDelta: toPaisa(50), stock: 2 }, added.value.id);
    assert.equal(edited.ok, true);
    check('variant added and edited');
    assert.deepEqual(await deleteVariant(productId, added.value.id), { ok: true, value: { id: added.value.id } });
    assert.deepEqual(await deleteVariant(productId, added.value.id), { ok: false, reason: 'not-found' });
    check('variant deleted once, second delete is not-found');

    // Coupon lifecycle.
    const code = `ADM${tag}`;
    const coupon = await createCoupon({
      code, description: 'check coupon', discountType: 'PERCENT', value: 10,
      minSubtotal: 0, maxUses: 5, expiresAt: null,
    });
    assert.equal(coupon.ok, true);
    if (!coupon.ok) throw new Error('unreachable');
    couponId = coupon.value.id;
    const dup = await createCoupon({
      code, description: null, discountType: 'FIXED', value: 500, minSubtotal: 0, maxUses: null, expiresAt: null,
    });
    assert.deepEqual(dup, { ok: false, reason: 'sku-taken' });
    check('coupon created; duplicate code rejected');

    assert.deepEqual(await setCouponActive(couponId, false), { ok: true, value: { id: couponId } });
    const inactive = await prisma.coupon.findUniqueOrThrow({ where: { id: couponId }, select: { isActive: true } });
    assert.equal(inactive.isActive, false);
    check('coupon deactivated');

    console.log('\nadmin catalog check passed');
  } finally {
    if (productId) await prisma.product.delete({ where: { id: productId } }).catch(() => {});
    if (couponId) await deleteCoupon(couponId).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
