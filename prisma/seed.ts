import { config } from 'dotenv';
import { createPrismaClient } from '../lib/prisma';
import { CATEGORIES, INITIAL_COUPONS, INITIAL_PRODUCTS } from './seed-data';
import { toPaisa } from '../lib/money';

config({ path: '.env.local', quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Add the pooled Neon URL to .env.local.');
}

// Seeding is a demo/local convenience. Production catalog/coupons are owned
// through the admin area, so refuse to run there unless explicitly forced.
const isProduction = process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production';
if (isProduction && process.env.SEED_ALLOW_PRODUCTION !== 'true') {
  throw new Error(
    'Refusing to seed a production database. Set SEED_ALLOW_PRODUCTION=true only if you really mean it.',
  );
}

const demoCouponsActive = process.env.SEED_DEMO_COUPONS_ACTIVE === 'true';

const prisma = createPrismaClient(process.env.DATABASE_URL);

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Demo seed. Catalog/coupon data is derived from the original mock UI data and is
 * explicitly labelled demo data: prices are converted 1:1 from mock display amounts
 * into BDT paisa. Reviews, ratings, orders, and sales figures are intentionally not
 * seeded because they would be invented.
 */
async function main() {
  const categoryIds = new Map<string, string>();

  for (const name of CATEGORIES.filter((category) => category !== 'All')) {
    const category = await prisma.category.upsert({
      where: { slug: slugify(name) },
      update: {},
      create: { name, slug: slugify(name) },
    });
    categoryIds.set(name, category.id);
  }

  for (const product of INITIAL_PRODUCTS) {
    const categoryId = categoryIds.get(product.category);
    if (!categoryId) continue;

    const slug = slugify(product.title);
    // Existing rows are left untouched: re-seeding must never overwrite live
    // prices, stock, or admin edits. Only missing demo rows are inserted.
    const saved = await prisma.product.upsert({
      where: { slug },
      update: {},
      create: {
        slug,
        title: product.title,
        brand: product.brand,
        description: product.description,
        categoryId,
        basePrice: toPaisa(product.price),
        compareAtPrice: product.originalPrice ? toPaisa(product.originalPrice) : null,
        status: 'ACTIVE',
        images: product.images,
        features: product.features,
        specifications: product.specifications,
      },
    });

    type SeedVariant = { id: string; name: string; stock: number; priceDelta?: number; attributes?: Record<string, string>; image?: string };
    const variants =
      product.variants && product.variants.length > 0
        ? (product.variants as SeedVariant[]).map((variant) => ({
            sku: `DEMO-${product.id}-${variant.id}`.toUpperCase(),
            name: variant.name,
            priceDelta: Math.round((variant.priceDelta ?? 0) * 100),
            stock: variant.stock,
            attributes: variant.attributes ?? undefined,
            imageUrl: variant.image ?? null,
          }))
        : [
            {
              sku: `DEMO-${product.id}-DEFAULT`.toUpperCase(),
              name: 'Default',
              priceDelta: 0,
              stock: product.stock,
              attributes: undefined,
              imageUrl: null,
            },
          ];

    for (const variant of variants) {
      await prisma.variant.upsert({
        where: { sku: variant.sku },
        update: {},
        create: {
          productId: saved.id,
          sku: variant.sku,
          name: variant.name,
          priceDelta: variant.priceDelta,
          stock: variant.stock,
          attributes: variant.attributes,
          imageUrl: variant.imageUrl,
        },
      });
    }
  }

  for (const coupon of INITIAL_COUPONS) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: {},
      create: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountPercent ? 'PERCENT' : 'FIXED',
        value: coupon.discountPercent ?? toPaisa(coupon.discountAmount ?? 0),
        minSubtotal: toPaisa(coupon.minSubtotal),
        isActive: demoCouponsActive,
      },
    });
  }

  const [categories, products, variants, coupons] = await Promise.all([
    prisma.category.count(),
    prisma.product.count(),
    prisma.variant.count(),
    prisma.coupon.count(),
  ]);

  console.log(
    `Demo seed complete: ${categories} categories, ${products} products, ${variants} variants, ${coupons} coupons.`
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
