'use client';

import { useEffect, useSyncExternalStore } from 'react';

const CONSENT_KEY = 'zshop-cookie-consent';
const CONSENT_EVENT = 'zshop-cookie-consent-change';
const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

type Consent = 'accepted' | 'declined';
type Snapshot = Consent | null | 'unknown';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(CONSENT_EVENT, callback);
  return () => window.removeEventListener(CONSENT_EVENT, callback);
}

function getSnapshot(): Snapshot {
  try {
    const stored = window.localStorage.getItem(CONSENT_KEY);
    if (stored === 'accepted' || stored === 'declined') return stored;
  } catch {
    // localStorage unavailable (private mode etc.) — treat as undecided.
  }
  return null;
}

function getServerSnapshot(): Snapshot {
  return 'unknown';
}

function loadAnalytics(id: string) {
  if (document.getElementById('zshop-ga-script')) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = (...args: unknown[]) => {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', id, { anonymize_ip: true });
  const script = document.createElement('script');
  script.id = 'zshop-ga-script';
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Loads optional analytics only after explicit consent; renders nothing without a GA4 ID. */
export function AnalyticsConsent() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const consent = snapshot === 'unknown' ? null : snapshot;

  useEffect(() => {
    if (consent === 'accepted' && GA_ID) loadAnalytics(GA_ID);
  }, [consent]);

  if (snapshot === 'unknown') return null;
  if (!GA_ID || consent !== null) return null;

  const choose = (value: Consent) => {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // storage unavailable — choice is not persisted
    }
    window.dispatchEvent(new Event(CONSENT_EVENT));
  };

  return (
    <section
      aria-label="Cookie consent"
      className="fixed inset-x-3 bottom-20 z-[70] mx-auto max-w-xl rounded-2xl border border-line bg-card p-4 text-sm text-body shadow-lift md:bottom-4"
    >
      <p className="font-semibold text-ink">Optional analytics cookies</p>
      <p className="mt-1 text-xs leading-5">
        We use analytics only if you accept, to understand which pages are useful. No names, phone
        numbers, emails, or order details are sent. Read our{' '}
        <a href="/privacy" className="font-semibold text-primary hover:underline">
          Privacy policy
        </a>
        .
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => choose('accepted')}
          className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Accept analytics
        </button>
        <button
          type="button"
          onClick={() => choose('declined')}
          className="h-10 rounded-lg border border-line-strong bg-card px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
        >
          Decline
        </button>
      </div>
    </section>
  );
}
