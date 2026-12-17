import type { Metadata } from 'next';
import { SignIn } from '@clerk/nextjs';
import { clerkConfigured } from '@/lib/clerk-config';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: { index: false, follow: false },
};

const clerkAppearance = {
  variables: { colorPrimary: '#0b5e57', borderRadius: '0.75rem' },
};

export default function SignInPage() {
  if (!clerkConfigured()) {
    return (
      <div className="container-help py-16 text-center">
        <h1 className="text-2xl font-bold text-ink">Sign in is unavailable</h1>
        <p className="mt-2 text-sm text-muted">
          Authentication is not configured for this environment yet. You can still browse the catalog.
        </p>
      </div>
    );
  }

  return (
    <div className="flex justify-center bg-page px-4 py-12">
      <SignIn
        fallbackRedirectUrl="/account"
        signUpFallbackRedirectUrl="/account"
        appearance={clerkAppearance}
      />
    </div>
  );
}
