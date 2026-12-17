import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse, type NextRequest } from 'next/server';
import { clerkConfigured } from '@/lib/clerk-config';

// Without Clerk keys the public catalog still runs; account/admin pages fail
// closed because their server-side guards require a Clerk session. The
// middleware only preserves the return path for signed-out visitors.
const isProtected = createRouteMatcher(['/account(.*)']);
const isAdminRoute = createRouteMatcher(['/admin(.*)']);

/** Fail closed with a real 404 status before any streaming starts. */
function notFoundResponse(req: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL('/__not-found', req.url), { status: 404 });
}

const middleware = clerkConfigured()
  ? clerkMiddleware(
      async (auth, req) => {
        if (isAdminRoute(req)) {
          const { userId } = await auth();
          if (!userId) return notFoundResponse(req);
          return;
        }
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
  : (req: NextRequest) => (isAdminRoute(req) ? notFoundResponse(req) : NextResponse.next());

export default middleware;

export const config = {
  matcher: ['/((?!_next).*)', '/(api|trpc)(.*)', '/__clerk/(.*)'],
};
