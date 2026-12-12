import { config } from 'dotenv';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from './generated/client';
import { CATEGORIES, INITIAL_COUPONS, INITIAL_PRODUCTS } from '../data/mockData';
import { toPaisa } from '../lib/money';

config({ path: '.env.local', quiet: true });

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is not set. Add the pooled Neon URL to .env.local.');
}

const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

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
      update: { name },
      create: { name, slug: slugify(name) },
    });
    categoryIds.set(name, category.id);
  }

  for (const product of INITIAL_PRODUCTS) {
    const categoryId = categoryIds.get(product.category);
    if (!categoryId) continue;

    const slug = slugify(product.title);
    const saved = await prisma.product.upsert({
      where: { slug },
      update: {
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

    const variants =
      product.variants && product.variants.length > 0
        ? product.variants.map((variant) => ({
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
        update: {
          productId: saved.id,
          name: variant.name,
          priceDelta: variant.priceDelta,
          stock: variant.stock,
          attributes: variant.attributes,
          imageUrl: variant.imageUrl,
        },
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
