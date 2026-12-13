import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { clerkConfigured } from '@/lib/clerk-config';

// Without Clerk keys the public catalog still runs; account/admin pages fail
// closed because their server-side guards require a Clerk session.
const middleware = clerkConfigured()
  ? clerkMiddleware({ frontendApiProxy: { enabled: true } })
  : () => NextResponse.next();

export default middleware;

export const config = {
  matcher: [
    '/((?!_next).*)',
    '/(api|trpc)(.*)',
    '/__clerk/(.*)',
  ],
};
