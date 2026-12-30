'use client';

import { useMemo, useState } from 'react';
import { CALCULATORS, CATEGORIES, type CalcCategory } from '@/lib/calculators';
import { ArrowIcon } from '@/components/ui/Icons';
import { CalcIcon } from './CalcIcon';

export function CalculatorsIndex() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<CalcCategory | 'all'>('all');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return CALCULATORS.filter((c) => (cat === 'all' || c.category === cat) && (!t || `${c.title} ${c.summary}`.toLowerCase().includes(t)));
  }, [q, cat]);

  return (
    <section aria-labelledby="calc-heading" className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-caption font-medium uppercase tracking-[0.2em] text-text-muted">Palm Setu / Calculators</p>
      <h1 id="calc-heading" className="mt-3 font-display text-[36px] leading-[42px] text-text-primary sm:text-[52px] sm:leading-[58px]">
        Vedic calculators
      </h1>
      <p className="mt-4 max-w-2xl text-body text-text-secondary">
        {CALCULATORS.length} instruments on the same astronomical engine the Palm Setu readings run on. Free, no account needed.
        Calculate here, then ask the AI Astrologer what it means for you.
      </p>

      <div className="mt-8 max-w-md">
        <label htmlFor="calc-search" className="sr-only">Search calculators</label>
        <div className="flex h-12 items-center gap-3 rounded-pill border border-border bg-surface/70 px-4 focus-within:border-brand-accentBorder">
          <svg viewBox="0 0 20 20" className="h-4 w-4 text-text-muted" aria-hidden="true">
            <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input id="calc-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search instruments..." className="h-full flex-1 bg-transparent text-body text-text-primary placeholder:text-text-muted focus:outline-none" />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {[{ id: 'all' as const, label: 'All' }, ...CATEGORIES].map((c) => {
          const n = c.id === 'all' ? CALCULATORS.length : CALCULATORS.filter((x) => x.category === c.id).length;
          const active = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={active}
              onClick={() => setCat(c.id)}
              className={`rounded-pill border px-4 py-2 text-small transition-colors ${
                active ? 'border-brand-accentBorder bg-brand-accentMuted text-text-primary' : 'border-border text-text-secondary hover:text-text-primary'
              }`}
            >
              {c.label} <span className="ml-1 text-caption text-text-muted">{n}</span>
            </button>
          );
        })}
      </div>

      {list.length ? (
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          {list.map((c) => {
            const catInfo = CATEGORIES.find((x) => x.id === c.category)!;
            return (
              <li key={c.id}>
                <a
                  href={`#calc-${c.id}`}
                  className="group flex h-full flex-col rounded-xl border border-border bg-surface/80 p-6 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-brand-accentBorder motion-reduce:hover:translate-y-0"
                  style={{ background: `radial-gradient(90% 80% at 100% 0%, color-mix(in srgb, ${catInfo.tint} 10%, transparent), transparent 60%), rgba(17,23,41,0.8)` }}
                >
                  <div className="flex flex-1 items-start gap-4">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border" style={{ borderColor: `color-mix(in srgb, ${catInfo.tint} 40%, transparent)`, background: `color-mix(in srgb, ${catInfo.tint} 12%, transparent)`, color: catInfo.tint }}>
                      <CalcIcon id={c.id} />
                    </span>
                    <div>
                      <h2 className="font-display text-[21px] leading-[27px] text-text-primary">{c.title}</h2>
                      <p className="mt-1.5 text-small text-text-secondary">{c.summary}</p>
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-border-subtle pt-4">
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 font-mono text-[12px] tracking-wide text-text-secondary">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: catInfo.tint }} aria-hidden="true" />
                      {catInfo.label}
                    </span>
                    <span className="inline-flex items-center gap-2 text-caption font-medium uppercase tracking-[0.18em] text-text-secondary group-hover:text-text-primary">
                      Open <ArrowIcon className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-10 text-body text-text-muted">No calculator matches &ldquo;{q}&rdquo;.</p>
      )}
    </section>
  );
}
