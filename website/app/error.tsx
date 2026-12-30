'use client';

import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="container-page flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-4 font-display text-display">We could not load this page</h1>
      <p className="mt-4 max-w-md text-body text-text-secondary">Please try again. If it keeps happening, write to support@palmsetu.com.</p>
      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-12 items-center rounded-pill bg-cta px-6 font-medium text-white hover:brightness-110"
        >
          Try again
        </button>
        <a href="/" className="inline-flex h-12 items-center rounded-pill border border-border px-6 font-medium text-text-primary hover:bg-surface-elevated">
          Home
        </a>
      </div>
    </section>
  );
}
