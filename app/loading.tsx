import { ProductGridSkeleton, Skeleton } from '@/components/ui/skeleton';

export default function HomeLoading() {
  return (
    <div className="container-page space-y-10 py-5 sm:py-6">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-[68px] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-[340px] rounded-2xl" />
      <div>
        <Skeleton className="mb-4 h-7 w-52" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="aspect-[4/3] rounded-xl" />
          ))}
        </div>
      </div>
      <ProductGridSkeleton count={4} />
    </div>
  );
}
