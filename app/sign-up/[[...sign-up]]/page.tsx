import type { Metadata } from 'next';
import { SignUp } from '@clerk/nextjs';
import { clerkConfigured } from '@/lib/clerk-config';

export const metadata: Metadata = {
  title: 'Create account',
  robots: { index: false, follow: false },
};

export default function SignUpPage() {
  if (!clerkConfigured()) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-bold">Authentication is not configured</h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Add <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code> to{' '}
          <code>.env.local</code>, then restart the dev server.
        </p>
      </div>
    );
  }

  return (
    <div className="flex justify-center px-4 py-12">
      <SignUp fallbackRedirectUrl="/account" signInFallbackRedirectUrl="/account" />
    </div>
  );
}
