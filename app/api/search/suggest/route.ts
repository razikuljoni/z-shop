import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 60);
  if (q.length < 2) {
    return NextResponse.json({ products: [], categories: [] });
  }

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        OR: [
          { title: { contains: q, mode: 'insensitive' } },
          { brand: { contains: q, mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        slug: true,
        title: true,
        brand: true,
        category: { select: { name: true } },
      },
    }),
    prisma.category.findMany({
      where: { name: { contains: q, mode: 'insensitive' } },
      orderBy: { name: 'asc' },
      take: 3,
      select: { slug: true, name: true },
    }),
  ]);

  return NextResponse.json(
    {
      products: products.map((product) => ({
        slug: product.slug,
        title: product.title,
        brand: product.brand,
        categoryName: product.category.name,
      })),
      categories,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
