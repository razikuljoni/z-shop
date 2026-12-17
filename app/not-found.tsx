import Link from 'next/link';
import { Home, Search } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="container-help flex flex-col items-center py-20 text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-primary">404</p>
      <h1 className="mt-2 text-2xl font-bold text-ink sm:text-[32px]">Page not found</h1>
      <p className="mt-2 max-w-md text-[15px] text-muted">
        The page you are looking for does not exist, moved, or the link may be out of date.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
          <Home size={18} aria-hidden="true" /> Back to home
        </Link>
        <Link href="/search" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
          <Search size={18} aria-hidden="true" /> Browse products
        </Link>
      </div>
    </div>
  );
}
