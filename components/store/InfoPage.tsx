import Link from 'next/link';
import { STATIC_PAGE_UPDATED } from '@/lib/seo';

export function InfoPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <div className="container-page max-w-3xl py-8 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-muted">
        <Link href="/" className="hover:text-primary">
          Home
        </Link>
        <span aria-hidden="true" className="mx-1.5">/</span>
        <span className="text-body">{title}</span>
      </nav>
      <header className="mt-4 border-b border-line pb-5">
        <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-2 text-base text-body">{intro}</p>
        <p className="mt-3 text-xs text-muted">Last updated: {STATIC_PAGE_UPDATED}</p>
      </header>
      <article className="mt-6 space-y-7 text-[15px] leading-7 text-body [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-ink [&_a]:font-semibold [&_a]:text-primary [&_a:hover]:underline [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </article>
    </div>
  );
}
