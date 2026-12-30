'use client';

import { useState } from 'react';
import { ArrowIcon } from '@/components/ui/Icons';
import { Crumb, ELEMENTS, ErrorNote, Loading, PERIODS, SIGN_GLYPH, todayLocal, useContent, type Period } from './shared';

type Overview = { period: Period; date: string; signs: { sign: string; rashi: string; rulingPlanet: string | null; headline: string; score: number }[] };

export function HoroscopesIndex() {
  const [period, setPeriod] = useState<Period>('daily');
  const { data, error, loading } = useContent<Overview>(`/horoscopes?period=${period}&date=${todayLocal()}`);
  const bySign = new Map((data?.signs ?? []).map((s) => [s.sign, s]));

  return (
    <section aria-labelledby="hs-title" className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Crumb items={[{ label: 'Palm Setu' }, { label: 'Horoscopes' }]} />
      <h1 id="hs-title" className="mt-3 font-display text-[36px] leading-[42px] text-text-primary sm:text-[52px] sm:leading-[58px]">Rashi horoscopes</h1>
      <p className="mt-4 max-w-2xl text-body text-text-secondary">
        Vedic horoscopes are read from your Moon sign (Rashi), not your Sun sign. Each one is calculated from where the planets actually are today, counted
        from your Rashi using the classical Gochara rules.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Period" className="flex rounded-pill border border-border p-1">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={period === p.id}
              onClick={() => setPeriod(p.id)}
              className={`rounded-pill px-4 py-1.5 text-small font-medium transition-colors ${period === p.id ? 'bg-cta text-white' : 'text-text-secondary hover:text-text-primary'}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <a href="#calc-moon-sign" className="inline-flex items-center gap-2 rounded-pill border border-brand-goldBorder bg-brand-goldMuted px-4 py-2 text-small font-medium text-brand-gold hover:brightness-110">
          Don&apos;t know your Rashi? Find it <ArrowIcon className="h-4 w-4" />
        </a>
      </div>

      {error ? <div className="mt-8"><ErrorNote message={error} /></div> : null}
      {loading && !data ? <Loading label="Calculating today's transits..." /> : null}

      <div className="mt-10 space-y-10">
        {ELEMENTS.map((el) => (
          <div key={el.name}>
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-title text-text-primary">{el.name}</h2>
              <span className="text-caption uppercase tracking-[0.16em]" style={{ color: el.tint }}>{el.sanskrit}</span>
              <span className="text-caption text-text-muted">{el.gist}</span>
            </div>
            <ul className="mt-4 grid gap-4 md:grid-cols-3">
              {el.signs.map((s) => {
                const d = bySign.get(s);
                return (
                  <li key={s}>
                    <a
                      href={`#horoscope-${s.toLowerCase()}-${period}`}
                      className="group flex h-full flex-col rounded-xl border border-border bg-surface/80 p-5 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-brand-accentBorder motion-reduce:hover:translate-y-0"
                      style={{ background: `radial-gradient(90% 70% at 100% 0%, color-mix(in srgb, ${el.tint} 10%, transparent), transparent 60%), rgba(17,23,41,0.8)` }}
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full border text-[24px]" style={{ borderColor: `color-mix(in srgb, ${el.tint} 45%, transparent)`, color: el.tint }} aria-hidden="true">
                          {SIGN_GLYPH[s]}{'︎'}
                        </span>
                        <div>
                          <h3 className="font-display text-[20px] leading-tight text-text-primary">{s}</h3>
                          <p className="text-caption text-text-muted">{d?.rashi ?? ''}{d?.rulingPlanet ? ` · ruled by ${d.rulingPlanet}` : ''}</p>
                        </div>
                      </div>
                      <p className="mt-4 flex-1 text-small text-text-secondary">{d?.headline ?? ' '}</p>
                      <span className="mt-4 inline-flex items-center gap-2 text-caption font-medium uppercase tracking-[0.18em] text-text-secondary group-hover:text-text-primary">
                        Read <ArrowIcon className="h-4 w-4" />
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
