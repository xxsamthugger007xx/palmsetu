'use client';

import { SparkleIcon } from '@/components/ui/Icons';
import { Crumb, ErrorNote, Loading, PERIODS, SIGN_GLYPH, Stars, todayLocal, useContent, type Period } from './shared';
import { useState } from 'react';

const AREA_LABEL: Record<string, string> = { love: 'Love', career: 'Career', money: 'Money', health: 'Health' };
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function shift(date: string, period: Period, dir: number) {
  const d = new Date(`${date}T12:00:00`);
  if (period === 'daily') d.setDate(d.getDate() + dir);
  else if (period === 'monthly') d.setMonth(d.getMonth() + dir, 1);
  else d.setFullYear(d.getFullYear() + dir, 0, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function HoroscopeView({ sign, period, onAsk }: { sign: string; period: Period; onAsk: (q: string) => void }) {
  const Sign = sign.charAt(0).toUpperCase() + sign.slice(1);
  const [date, setDate] = useState(todayLocal);
  const { data: h, error, loading } = useContent<any>(`/horoscopes/${sign}/${period}?date=${date}`);

  return (
    <section aria-labelledby="hv-title" className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <Crumb items={[{ label: 'Horoscopes', href: '#horoscopes' }, { label: Sign }]} />
      <div className="mt-4 flex items-center gap-4">
        <span className="flex h-16 w-16 items-center justify-center rounded-full border border-brand-accentBorder bg-brand-accentMuted text-[32px] text-brand-highlight" aria-hidden="true">
          {SIGN_GLYPH[Sign]}{'︎'}
        </span>
        <div>
          <h1 id="hv-title" className="font-display text-[32px] leading-[38px] text-text-primary sm:text-[40px] sm:leading-[46px]">
            {Sign} {PERIODS.find((p) => p.id === period)?.label.toLowerCase()} horoscope
          </h1>
          <p className="text-small text-text-secondary">
            {h?.sign?.rashi ? `${h.sign.rashi} Rashi` : ''}{h?.sign?.rulingPlanet ? ` · ruled by ${h.sign.rulingPlanet}` : ''}{h?.sign?.element ? ` · ${h.sign.element}` : ''}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Period" className="flex rounded-pill border border-border p-1">
          {PERIODS.map((p) => (
            <a
              key={p.id}
              role="tab"
              aria-selected={period === p.id}
              href={`#horoscope-${sign}-${p.id}`}
              className={`rounded-pill px-4 py-1.5 text-small font-medium transition-colors ${period === p.id ? 'bg-cta text-white' : 'text-text-secondary hover:text-text-primary'}`}
            >
              {p.label}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setDate((d) => shift(d, period, -1))} className="rounded-pill border border-border px-3 py-1.5 text-small text-text-secondary hover:text-text-primary" aria-label="Previous">
            &larr;
          </button>
          <span className="min-w-[10rem] text-center text-small text-text-primary">{h?.label ?? ''}</span>
          <button type="button" onClick={() => setDate((d) => shift(d, period, 1))} className="rounded-pill border border-border px-3 py-1.5 text-small text-text-secondary hover:text-text-primary" aria-label="Next">
            &rarr;
          </button>
        </div>
      </div>

      {error ? <div className="mt-6"><ErrorNote message={error} /></div> : null}
      {loading && !h ? <Loading label="Reading the transits..." /> : null}

      {h ? (
        <div className={`mt-8 space-y-8 ${loading ? 'opacity-60' : ''}`}>
          <p className="font-display text-[22px] leading-[30px] text-text-primary">{h.headline}</p>

          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(h.areas as Record<string, { score: number; text: string }>).map(([k, v]) => (
              <div key={k} className="rounded-lg border border-border bg-surface/70 p-4">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-text-primary">{AREA_LABEL[k]}</p>
                  <Stars n={v.score} label={AREA_LABEL[k]} />
                </div>
                <p className="mt-2 text-small text-text-secondary">{v.text}</p>
              </div>
            ))}
          </div>

          <div>
            <h2 className="mb-3 font-display text-title text-text-primary">Why: the transits</h2>
            <ul className="space-y-2">
              {(h.overview as string[]).map((l) => (
                <li key={l} className="flex gap-3 text-body text-text-secondary">
                  <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-accent" aria-hidden="true" />
                  {l}
                </li>
              ))}
            </ul>
          </div>

          {h.keyDates?.length ? (
            <div>
              <h2 className="mb-3 font-display text-title text-text-primary">Key dates</h2>
              <ul className="space-y-2">
                {h.keyDates.map((k: any) => (
                  <li key={k.date + k.body} className="flex flex-col gap-1 rounded-lg border border-border bg-surface/70 px-4 py-3 text-small sm:flex-row sm:items-center sm:gap-4">
                    <span className="w-28 shrink-0 font-medium text-text-primary">{fmt(k.date)}</span>
                    <span className="text-text-secondary">{k.text}</span>
                    <span className={`sm:ml-auto ${k.good ? 'text-status-success' : 'text-status-warning'}`}>{k.good ? 'Helpful' : 'Take care'}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {h.saturn && (h.saturn.start || h.saturn.end) ? (
            <p className="rounded-lg border border-brand-goldBorder bg-[rgba(242,190,92,0.06)] px-4 py-3 text-small text-text-secondary">
              <span className="font-medium text-brand-gold">Saturn this year: </span>
              {h.saturn.start ? `starts in the ${h.saturn.start}` : 'starts outside Sade Sati and Dhaiya'}
              {h.saturn.end && h.saturn.end !== h.saturn.start ? `, ends in the ${h.saturn.end}` : ''}. <a href="#calc-sade-sati" className="text-brand-accent hover:text-brand-highlight">Check your exact dates</a>
            </p>
          ) : null}

          {h.quarters ? (
            <div>
              <h2 className="mb-3 font-display text-title text-text-primary">Quarter by quarter</h2>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[480px] text-small">
                  <thead>
                    <tr className="bg-surface-elevated text-left">
                      <th scope="col" className="px-4 py-3 font-medium text-text-secondary">Quarter</th>
                      {Object.keys(AREA_LABEL).map((a) => <th key={a} scope="col" className="px-4 py-3 font-medium text-text-secondary">{AREA_LABEL[a]}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle bg-surface/70">
                    {h.quarters.map((q: any) => (
                      <tr key={q.quarter}>
                        <th scope="row" className="px-4 py-3 text-left font-medium text-text-primary">{q.months}</th>
                        {Object.keys(AREA_LABEL).map((a) => <td key={a} className="px-4 py-3"><Stars n={q.areas[a]} label={`${AREA_LABEL[a]} ${q.months}`} /></td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-surface/70 p-4"><p className="text-caption uppercase tracking-[0.14em] text-text-muted">Lucky colour</p><p className="mt-1 font-display text-[20px] text-text-primary">{h.lucky.color}</p></div>
            <div className="rounded-lg border border-border bg-surface/70 p-4"><p className="text-caption uppercase tracking-[0.14em] text-text-muted">Lucky number</p><p className="mt-1 font-display text-[20px] text-text-primary">{h.lucky.number}</p></div>
            <div className="rounded-lg border border-border bg-surface/70 p-4"><p className="text-caption uppercase tracking-[0.14em] text-text-muted">Best-placed planet</p><p className="mt-1 font-display text-[20px] text-text-primary">{h.lucky.planet}</p></div>
          </div>

          <div className="rounded-xl border border-border bg-surface/70 p-6">
            <p className="flex items-center gap-2 text-small font-medium text-text-primary"><SparkleIcon className="h-4 w-4 text-brand-accent" /> This is for everyone with a {Sign} Moon</p>
            <p className="mt-1 text-small text-text-secondary">Your own chart adds your Ascendant, dashas and planetary strengths. Ask the AI Astrologer for a reading from your birth details.</p>
            <button type="button" onClick={() => onAsk(`What does ${period === 'daily' ? 'today' : period === 'monthly' ? 'this month' : 'this year'} look like for me?`)} className="mt-4 rounded-lg border border-border bg-bg/40 px-4 py-3 text-left font-display text-[16px] text-text-primary hover:border-brand-accentBorder hover:bg-surface-elevated">
              What does {period === 'daily' ? 'today' : period === 'monthly' ? 'this month' : 'this year'} look like for me?
            </button>
          </div>
          <p className="text-caption text-text-muted">Sign-level transits apply to everyone sharing this Moon sign. For reflection, not a prediction or professional advice.</p>
        </div>
      ) : null}
    </section>
  );
}
