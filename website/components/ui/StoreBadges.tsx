import { STORE_LINKS } from '@/lib/content';

// PLACEHOLDER badges. Once the listings are live, replace these with the
// official "Download on the App Store" and "Get it on Google Play" artwork
// (both stores require their official badges) and set STORE_LINKS in lib/content.ts.

type Store = 'appStore' | 'googlePlay';

const meta: Record<Store, { top: string; name: string; icon: React.ReactNode }> = {
  appStore: {
    top: 'Download on the',
    name: 'App Store',
    icon: (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
        <path d="M10.5 18.5h3" strokeLinecap="round" />
      </svg>
    ),
  },
  googlePlay: {
    top: 'Get it on',
    name: 'Google Play',
    icon: (
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M6 3.5v17l13-8.5z" />
      </svg>
    ),
  },
};

function Badge({ store }: { store: Store }) {
  const href = STORE_LINKS[store];
  const m = meta[store];
  const inner = (
    <>
      <span className="text-text-primary">{m.icon}</span>
      <span className="flex flex-col text-left leading-tight">
        <span className="text-[11px] text-text-secondary">{href ? m.top : 'Coming soon to'}</span>
        <span className="text-[16px] font-semibold text-text-primary">{m.name}</span>
      </span>
    </>
  );
  const cls =
    'inline-flex h-[52px] min-w-[168px] items-center gap-3 rounded-lg border border-border bg-black/40 px-4 transition-colors';

  if (!href) {
    return (
      <span className={`${cls} cursor-default`} aria-label={`${m.name}: coming soon`}>
        {inner}
      </span>
    );
  }
  return (
    <a
      href={href}
      className={`${cls} hover:border-brand-accentBorder hover:bg-surface-elevated`}
      aria-label={`${m.top} ${m.name}`}
      rel="noopener"
    >
      {inner}
    </a>
  );
}

export function StoreBadges({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <Badge store="appStore" />
      <Badge store="googlePlay" />
    </div>
  );
}
