import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { clerkConfigured } from '@/lib/clerk-config';

// Without Clerk keys the public catalog still runs; account/admin pages fail
// closed because their server-side guards require a Clerk session. The
// middleware only preserves the return path for signed-out visitors.
const isProtected = createRouteMatcher(['/account(.*)', '/cart(.*)', '/checkout(.*)']);

const middleware = clerkConfigured()
  ? clerkMiddleware(
      async (auth, req) => {
        if (!isProtected(req)) return;
        const { userId } = await auth();
        if (userId) return;
        const url = req.nextUrl.clone();
        url.pathname = '/sign-in';
        url.search = `?redirect_url=${encodeURIComponent(req.nextUrl.pathname + req.nextUrl.search)}`;
        return NextResponse.redirect(url);
      },
      { frontendApiProxy: { enabled: true } },
    )
  : () => NextResponse.next();

export default middleware;

export const config = {
  matcher: ['/((?!_next).*)', '/(api|trpc)(.*)', '/__clerk/(.*)'],
};
