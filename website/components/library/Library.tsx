'use client';

import { useMemo, useState } from 'react';
import { ArrowIcon, SparkleIcon } from '@/components/ui/Icons';
import { Crumb, ErrorNote, Loading, useContent } from '@/components/horoscopes/shared';

type Item = { id: string; category: string; system: 'vedic' | 'western'; name: string; summary: string; aliases: string[] };

export const LIB_CATEGORIES: { id: string; label: string }[] = [
  { id: 'vedicConcept', label: 'Concepts, yogas & doshas' },
  { id: 'vedicRashi', label: 'Rashis' },
  { id: 'vedicNakshatra', label: 'Nakshatras' },
  { id: 'vedicGraha', label: 'Grahas' },
  { id: 'vedicBhava', label: 'Bhavas (houses)' },
  { id: 'vedicDasha', label: 'Dashas' },
  { id: 'westernSign', label: 'Western signs' },
  { id: 'westernHouse', label: 'Western houses' },
  { id: 'westernPlanet', label: 'Western planets' },
  { id: 'westernAspect', label: 'Aspects' },
  { id: 'westernConcept', label: 'Western concepts' },
];

export function LibraryIndex() {
  const { data, error, loading } = useContent<{ items: Item[] }>('/library');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const items = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.items ?? []).filter(
      (i) => (cat === 'all' || i.category === cat) && (!t || `${i.name} ${i.summary} ${i.aliases.join(' ')}`.toLowerCase().includes(t)),
    );
  }, [data, q, cat]);

  return (
    <section aria-labelledby="lib-title" className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Crumb items={[{ label: 'Palm Setu' }, { label: 'Library' }]} />
      <h1 id="lib-title" className="mt-3 font-display text-[36px] leading-[42px] text-text-primary sm:text-[52px] sm:leading-[58px]">Astrology library</h1>
      <p className="mt-4 max-w-2xl text-body text-text-secondary">
        {data ? `${data.items.length} entries` : 'Entries'} on rashis, nakshatras, grahas, houses, dashas, yogas, doshas and the Panchang, written in plain language. This is
        the same reference the AI Astrologer draws on.
      </p>
      <div className="mt-8 max-w-md">
        <label htmlFor="lib-search" className="sr-only">Search the library</label>
        <input
          id="lib-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search: Sade Sati, Rohini, 7th house, Rahu..."
          className="h-12 w-full rounded-pill border border-border bg-surface/70 px-5 text-body text-text-primary placeholder:text-text-muted focus:border-brand-accentBorder focus:outline-none"
        />
      </div>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {[{ id: 'all', label: 'All' }, ...LIB_CATEGORIES].map((c) => {
          const n = c.id === 'all' ? data?.items.length ?? 0 : (data?.items ?? []).filter((i) => i.category === c.id).length;
          if (c.id !== 'all' && !n) return null;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={cat === c.id}
              onClick={() => setCat(c.id)}
              className={`rounded-pill border px-3.5 py-1.5 text-small transition-colors ${cat === c.id ? 'border-brand-accentBorder bg-brand-accentMuted text-text-primary' : 'border-border text-text-secondary hover:text-text-primary'}`}
            >
              {c.label} <span className="ml-1 text-caption text-text-muted">{n}</span>
            </button>
          );
        })}
      </div>
      {error ? <div className="mt-8"><ErrorNote message={error} /></div> : null}
      {loading && !data ? <Loading /> : null}
      <ul className="mt-8 grid gap-3 md:grid-cols-2">
        {items.map((i) => (
          <li key={i.id}>
            <a href={`#learn-${i.id}`} className="group flex h-full flex-col rounded-lg border border-border bg-surface/70 p-5 transition-colors hover:border-brand-accentBorder">
              <span className="text-caption uppercase tracking-[0.14em] text-text-muted">{LIB_CATEGORIES.find((c) => c.id === i.category)?.label}</span>
              <span className="mt-1 font-display text-[19px] leading-[25px] text-text-primary">{i.name}</span>
              <span className="mt-2 line-clamp-3 text-small text-text-secondary">{i.summary}</span>
            </a>
          </li>
        ))}
      </ul>
      {data && !items.length ? <p className="mt-8 text-body text-text-muted">Nothing matches &ldquo;{q}&rdquo;.</p> : null}
    </section>
  );
}

export function LibraryEntry({ id, onAsk }: { id: string; onAsk: (q: string) => void }) {
  const { data: e, error, loading } = useContent<any>(`/library/${encodeURIComponent(id)}`);
  const { data: all } = useContent<{ items: Item[] }>('/library');
  const related = (all?.items ?? []).filter((i) => e && i.category === e.category && i.id !== e.featureId).slice(0, 6);
  const cat = LIB_CATEGORIES.find((c) => c.id === e?.category)?.label;
  return (
    <article aria-labelledby="le-title" className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <Crumb items={[{ label: 'Library', href: '#library' }, { label: cat ?? '' }]} />
      {error ? <div className="mt-6"><ErrorNote message={error} /></div> : null}
      {loading && !e ? <Loading /> : null}
      {e ? (
        <>
          <h1 id="le-title" className="mt-4 font-display text-[34px] leading-[40px] text-text-primary sm:text-[42px] sm:leading-[48px]">{e.name}</h1>
          <p className="mt-4 text-[18px] leading-[28px] text-text-primary">{e.summary}</p>
          {(e.rulingPlanet || e.element || e.modality) ? (
            <dl className="mt-6 flex flex-wrap gap-3">
              {e.rulingPlanet ? <div className="rounded-lg border border-border bg-surface/70 px-4 py-2"><dt className="text-caption text-text-muted">Ruled by</dt><dd className="text-text-primary">{e.rulingPlanet}</dd></div> : null}
              {e.element ? <div className="rounded-lg border border-border bg-surface/70 px-4 py-2"><dt className="text-caption text-text-muted">Element</dt><dd className="text-text-primary">{e.element}</dd></div> : null}
              {e.modality ? <div className="rounded-lg border border-border bg-surface/70 px-4 py-2"><dt className="text-caption text-text-muted">Quality</dt><dd className="text-text-primary">{e.modality}</dd></div> : null}
            </dl>
          ) : null}
          <div className="mt-6 space-y-4 text-body text-text-secondary">
            {String(e.detailed).split(/\n{2,}/).map((p: string) => <p key={p.slice(0, 30)}>{p}</p>)}
          </div>
          {e.traits?.length ? (
            <ul className="mt-6 flex flex-wrap gap-2">
              {e.traits.map((t: string) => <li key={t} className="rounded-pill border border-border px-3 py-1 text-caption text-text-secondary">{t}</li>)}
            </ul>
          ) : null}
          <p className="mt-6 rounded-md border border-border-subtle bg-bg/40 px-4 py-3 text-caption text-text-muted"><span className="text-text-secondary">What this does not mean: </span>{e.limitations}</p>
          <div className="mt-8 rounded-xl border border-border bg-surface/70 p-6">
            <p className="flex items-center gap-2 text-small font-medium text-text-primary"><SparkleIcon className="h-4 w-4 text-brand-accent" /> Ask about it</p>
            <button type="button" onClick={() => onAsk(`How does ${e.name} apply to my chart?`)} className="mt-3 rounded-lg border border-border bg-bg/40 px-4 py-3 text-left font-display text-[16px] text-text-primary hover:border-brand-accentBorder hover:bg-surface-elevated">
              How does {e.name} apply to my chart?
            </button>
          </div>
          {related.length ? (
            <div className="mt-10">
              <h2 className="mb-3 font-display text-title text-text-primary">More in {cat}</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {related.map((r) => (
                  <li key={r.id}>
                    <a href={`#learn-${r.id}`} className="flex items-center justify-between rounded-lg border border-border bg-surface/70 px-4 py-3 text-small text-text-primary hover:border-brand-accentBorder">
                      {r.name} <ArrowIcon className="h-4 w-4 text-text-muted" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </article>
  );
}
