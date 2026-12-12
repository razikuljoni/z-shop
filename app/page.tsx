import type { Metadata } from 'next';
import { getCategories, getNewArrivals } from '@/lib/catalog';
import { StoreHome } from '@/components/store/StoreHome';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const [categories, newArrivals] = await Promise.all([getCategories(), getNewArrivals(8)]);

  return <StoreHome categories={categories} newArrivals={newArrivals} />;
}
