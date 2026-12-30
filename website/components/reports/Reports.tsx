'use client';

import { useEffect, useState } from 'react';
import { profile, wealthReport, type ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { FormError, Spinner } from '@/components/ui/Dialog';
import { ArrowIcon, CheckIcon, SparkleIcon } from '@/components/ui/Icons';
import { BirthFields, draftToPerson, emptyDraft, placeIndexFor, type BirthDraft } from '@/components/calc/BirthFields';
import { Crumb } from '@/components/horoscopes/shared';

const SECTIONS = [
  'Wealth score', 'Wealth houses', 'Wealth yogas', 'Key planets', 'Income channels', 'Life map', 'When to act',
  'What works for you', 'What to watch', 'Remedies', 'Numerology for wealth', 'Action plan',
];

export function ReportsIndex() {
  return (
    <section aria-labelledby="rp-title" className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Crumb items={[{ label: 'Palm Setu' }, { label: 'Reports' }]} />
      <h1 id="rp-title" className="mt-3 font-display text-[36px] leading-[42px] text-text-primary sm:text-[52px] sm:leading-[58px]">In-depth reports</h1>
      <p className="mt-4 max-w-2xl text-body text-text-secondary">One-time readings prepared from your full birth chart. Every number in a report comes from the chart, and the method is shown.</p>

      <a href="#report-wealth" className="group mt-10 block overflow-hidden rounded-xl bg-[linear-gradient(160deg,rgba(242,190,92,0.55),rgba(106,90,240,0.45)_45%,rgba(178,63,158,0.35))] p-px">
        <div className="grid gap-6 rounded-[19px] bg-surface-elevated p-7 sm:p-9 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <span className="rounded-pill border border-brand-goldBorder bg-brand-goldMuted px-3 py-1 text-caption font-medium text-brand-gold">Artha · Wealth</span>
            <h2 className="mt-4 font-display text-[30px] leading-[36px] text-text-primary">Wealth Blueprint Report</h2>
            <p className="mt-3 text-body text-text-secondary">
              How your chart earns, holds and grows money: a wealth score with four sub-scores, your wealth yogas, the planets that matter most, the work your chart
              favours, a map of all nine Mahadashas and the windows in the next six years to act.
            </p>
            <span className="mt-6 inline-flex h-11 items-center gap-2 rounded-pill bg-cta px-6 text-small font-medium text-white group-hover:brightness-110">
              Prepare my report <ArrowIcon className="h-4 w-4" />
            </span>
            <p className="mt-3 text-caption text-text-muted">Free while in preview. Takes a few seconds.</p>
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2 self-center">
            {SECTIONS.map((s) => (
              <li key={s} className="flex items-center gap-2 text-small text-text-secondary"><CheckIcon className="h-4 w-4 text-brand-gold" />{s}</li>
            ))}
          </ul>
        </div>
      </a>

      <h2 className="mt-12 font-display text-title text-text-primary">More readings</h2>
      <ul className="mt-4 grid gap-4 md:grid-cols-3">
        {[
          { t: 'Kundli Milan report', d: 'Guna, Bhava and Graha Milan for two charts, with doshas.', h: '#calc-kundli-milan' },
          { t: 'Dasha timeline', d: 'All nine Mahadashas with Antardashas and the periods you are in now.', h: '#calc-dasha' },
          { t: 'Gemstone Advisor', d: 'Stones by life goal from your house lords, with classical cautions.', h: '#calc-gemstone' },
        ].map((x) => (
          <li key={x.t}>
            <a href={x.h} className="flex h-full flex-col rounded-lg border border-border bg-surface/70 p-5 hover:border-brand-accentBorder">
              <span className="font-display text-[19px] text-text-primary">{x.t}</span>
              <span className="mt-2 flex-1 text-small text-text-secondary">{x.d}</span>
              <span className="mt-4 inline-flex items-center gap-2 text-caption font-medium uppercase tracking-[0.18em] text-text-secondary">Open <ArrowIcon className="h-4 w-4" /></span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border-subtle pt-8 print:break-inside-avoid">
      <p className="text-caption font-medium uppercase tracking-[0.2em] text-brand-gold">{String(n).padStart(2, '0')}</p>
      <h2 className="mt-1 font-display text-[26px] leading-[32px] text-text-primary">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border bg-surface/70 p-4">
      <div className="flex items-baseline justify-between">
        <p className="text-small text-text-secondary">{label}</p>
        <p className="font-display text-[24px] text-text-primary">{value}<span className="text-caption text-text-muted">/100</span></p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-pill bg-bg/60" aria-hidden="true">
        <div className="h-full rounded-pill bg-[linear-gradient(90deg,#6A5AF0,#F2BE5C)]" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function WealthReport({ onAsk }: { onAsk: (q: string) => void }) {
  const { token } = useSession();
  const [d, setD] = useState<BirthDraft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [r, setR] = useState<any>(null);
  const [saved, setSaved] = useState<BirthDraft | null>(null);

  useEffect(() => {
    if (!token) return setSaved(null);
    profile.get(token).then((p) => setSaved({ name: '', date: p.birthDate, time: p.birthTime?.slice(0, 5) ?? '', unknownTime: !p.birthTime, place: placeIndexFor(p.birthPlace) })).catch(() => setSaved(null));
  }, [token]);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    const p = draftToPerson(d);
    if (!p) return setError('Please add a date, time (or tick "I don’t know") and place of birth.');
    setBusy(true);
    setError(null);
    try {
      setR(await wealthReport(p));
      setTimeout(() => document.getElementById('wr-top')?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  const ids = SECTIONS.map((s) => `wr-${s.toLowerCase().replace(/[^a-z]+/g, '-')}`);

  return (
    <section aria-labelledby="wr-title" className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <Crumb items={[{ label: 'Reports', href: '#reports' }, { label: 'Wealth Blueprint' }]} />
      <h1 id="wr-title" className="mt-3 font-display text-[32px] leading-[38px] text-text-primary sm:text-[42px] sm:leading-[48px]">Wealth Blueprint Report</h1>
      <p className="mt-3 max-w-2xl text-body text-text-secondary">Prepared from your full birth chart: the 2nd, 11th, 9th, 10th and 5th houses, their lords, Ashtakavarga bindus, wealth yogas and your dasha timeline.</p>

      {!r ? (
        <form onSubmit={run} className="mt-8 rounded-xl border border-border bg-surface/80 p-5 sm:p-7 print:hidden" noValidate>
          {saved ? (
            <button type="button" onClick={() => setD(saved)} className="mb-5 inline-flex items-center gap-2 rounded-pill border border-brand-accentBorder bg-brand-accentMuted px-4 py-2 text-small font-medium text-brand-highlight hover:brightness-110">
              Use my saved birth details
            </button>
          ) : null}
          <BirthFields idPrefix="wr" value={d} onChange={setD} withName />
          <div className="mt-5"><FormError message={error} /></div>
          <button type="submit" disabled={busy} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-cta font-medium text-white hover:brightness-110 disabled:opacity-60 sm:w-auto sm:px-8">
            {busy ? <Spinner /> : null} Prepare my report
          </button>
          <p className="mt-3 text-caption text-text-muted">An exact birth time matters here: house lords depend on your Ascendant. Details are not saved.</p>
        </form>
      ) : (
        <div id="wr-top" className="mt-8 scroll-mt-20">
          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" onClick={() => window.print()} className="rounded-pill border border-border px-4 py-2 text-small text-text-primary hover:bg-surface-elevated">Print or save as PDF</button>
            <button type="button" onClick={() => setR(null)} className="rounded-pill border border-border px-4 py-2 text-small text-text-secondary hover:text-text-primary">New report</button>
          </div>
          <nav aria-label="Report sections" className="mt-6 flex flex-wrap gap-2 print:hidden">
            {SECTIONS.map((s, i) => <a key={s} href={`#${ids[i]}`} onClick={(e) => { e.preventDefault(); document.getElementById(ids[i])?.scrollIntoView({ behavior: 'smooth' }); }} className="rounded-pill border border-border-subtle px-3 py-1 text-caption text-text-secondary hover:text-text-primary">{s}</a>)}
          </nav>
          {r.note ? <p className="mt-6 rounded-md border border-status-warning/40 bg-status-warning/10 px-4 py-3 text-small text-status-warning">{r.note}</p> : null}

          <div className="mt-8 rounded-xl border border-brand-goldBorder bg-[rgba(242,190,92,0.06)] p-6">
            <p className="text-caption uppercase tracking-[0.2em] text-brand-gold">Summary</p>
            <p className="mt-2 font-display text-[22px] leading-[30px] text-text-primary">{r.summary}</p>
          </div>

          <div className="mt-10 space-y-10">
            <Section id={ids[0]} n={1} title="Wealth score">
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <div className="relative grid h-36 w-36 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#F2BE5C ${r.scores.overall}%, rgba(160,178,230,0.12) 0)` }} role="img" aria-label={`Overall wealth score ${r.scores.overall} of 100`}>
                  <div className="grid h-[120px] w-[120px] place-items-center rounded-full bg-surface"><span className="font-display text-[38px] text-text-primary">{r.scores.overall}</span></div>
                </div>
                <div className="grid w-full gap-3 sm:grid-cols-2">
                  <Meter label="Wealth potential" value={r.scores.potential} />
                  <Meter label="Luck with money" value={r.scores.luck} />
                  <Meter label="Savings and assets" value={r.scores.savings} />
                  <Meter label="Income and gains" value={r.scores.income} />
                </div>
              </div>
              <p className="mt-4 text-caption text-text-muted">How this is scored: {r.scoring}</p>
            </Section>

            <Section id={ids[1]} n={2} title="Wealth houses">
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[560px] text-small">
                  <thead><tr className="bg-surface-elevated text-left">{['House', 'Lord', 'Lord placed', 'Occupants', 'Bindus', 'Score'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium text-text-secondary">{h}</th>)}</tr></thead>
                  <tbody className="divide-y divide-border-subtle bg-surface/70">
                    {r.houses.map((h: any) => (
                      <tr key={h.house}>
                        <th scope="row" className="px-4 py-3 text-left font-medium text-text-primary">{h.house} · {{ 2: 'Savings', 11: 'Gains', 9: 'Fortune', 10: 'Career', 5: 'Speculation & merit' }[h.house as 2]}</th>
                        <td className="px-4 py-3 text-text-secondary">{h.lord} ({h.lordDignity})</td>
                        <td className="px-4 py-3 text-text-secondary">House {h.lordHouse}</td>
                        <td className="px-4 py-3 text-text-secondary">{h.occupants.join(', ') || '-'}</td>
                        <td className="px-4 py-3 text-text-secondary">{h.bindus}</td>
                        <td className="px-4 py-3 text-text-primary">{h.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section id={ids[2]} n={3} title="Wealth yogas">
              {r.yogas.length ? (
                <ul className="space-y-3">{r.yogas.map((y: any) => <li key={y.name + y.formedBy} className="rounded-lg border border-border bg-surface/70 p-4"><p className="font-medium text-text-primary">{y.name}</p><p className="mt-1 text-small text-text-secondary">{y.formedBy}. {y.meaning}</p></li>)}</ul>
              ) : <p className="text-body text-text-secondary">No classical wealth yoga is formed in this chart. That is common, and the rest of the report still applies: wealth then depends more on the strength of the houses and the timing below.</p>}
            </Section>

            <Section id={ids[3]} n={4} title="Key planets">
              <ul className="grid gap-3 sm:grid-cols-2">{r.keyPlanets.map((p: any) => <li key={p.planet} className="rounded-lg border border-border bg-surface/70 p-4"><p className="font-display text-[19px] text-text-primary">{p.planet}</p><p className="text-caption text-text-muted">{p.roles.join(' · ')}</p><p className="mt-2 text-small text-text-secondary">{p.reading}</p></li>)}</ul>
            </Section>

            <Section id={ids[4]} n={5} title="Income channels">
              <ul className="space-y-3">{r.channels.map((c: any) => <li key={c.planet} className="rounded-lg border border-border bg-surface/70 p-4"><p className="font-medium text-text-primary">{c.planet} <span className="text-caption text-text-muted">({c.why})</span></p><p className="mt-1 text-small text-text-secondary">Traditionally favours {c.fields}.</p></li>)}</ul>
            </Section>

            <Section id={ids[5]} n={6} title="Life map: your nine Mahadashas">
              <ol className="space-y-2">{r.lifeMap.map((m: any) => (
                <li key={m.startDate} className={`flex flex-col gap-1 rounded-lg border px-4 py-3 text-small sm:flex-row sm:items-center sm:justify-between ${m.current ? 'border-brand-goldBorder bg-[rgba(242,190,92,0.06)]' : 'border-border bg-surface/70'}`}>
                  <span className="font-medium text-text-primary">{m.lord}{m.current ? ' · you are here' : ''}</span>
                  <span className="text-text-secondary">{fmt(m.startDate)} to {fmt(m.endDate)}</span>
                  <span className={m.rating === 'Go carefully' ? 'text-status-warning' : m.rating === 'Neutral' ? 'text-text-muted' : 'text-status-success'}>{m.rating}</span>
                </li>
              ))}</ol>
            </Section>

            <Section id={ids[6]} n={7} title="When to act (next six years)">
              <ul className="space-y-2">{r.windows.map((w: any) => (
                <li key={w.startDate} className="flex flex-col gap-1 rounded-lg border border-border bg-surface/70 px-4 py-3 text-small sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-medium text-text-primary">{w.maha} / {w.lord}</span>
                  <span className="text-text-secondary">{fmt(w.startDate)} to {fmt(w.endDate)}</span>
                  <span className={w.rating.endsWith('window') ? 'text-status-success' : w.rating.startsWith('Consolidate') ? 'text-status-warning' : 'text-text-muted'}>{w.rating}</span>
                </li>
              ))}</ul>
            </Section>

            <Section id={ids[7]} n={8} title="What works for you">
              {r.strengths.length ? <ul className="space-y-2">{r.strengths.map((s: string) => <li key={s} className="flex gap-3 text-body text-text-secondary"><CheckIcon className="mt-1 h-4 w-4 text-status-success" />{s}</li>)}</ul> : <p className="text-body text-text-secondary">No single factor stands out strongly; the chart is evenly balanced.</p>}
            </Section>

            <Section id={ids[8]} n={9} title="What to watch">
              {r.watch.length ? <ul className="space-y-2">{r.watch.map((s: string) => <li key={s} className="flex gap-3 text-body text-text-secondary"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-status-warning" aria-hidden="true" />{s}</li>)}</ul> : <p className="text-body text-text-secondary">No significant weak points among the wealth houses.</p>}
            </Section>

            <Section id={ids[9]} n={10} title="Remedies">
              <p className="text-body text-text-secondary">{r.remedies.why}</p>
              <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-surface/70 p-4"><dt className="text-caption uppercase tracking-[0.14em] text-text-muted">Mantra</dt><dd className="mt-1 text-small text-text-primary">{r.remedies.mantra}</dd></div>
                <div className="rounded-lg border border-border bg-surface/70 p-4"><dt className="text-caption uppercase tracking-[0.14em] text-text-muted">Charity</dt><dd className="mt-1 text-small text-text-primary">{r.remedies.charity}</dd></div>
                <div className="rounded-lg border border-border bg-surface/70 p-4"><dt className="text-caption uppercase tracking-[0.14em] text-text-muted">Gemstone</dt><dd className="mt-1 text-small text-text-primary">{r.remedies.gemstone ?? '-'}</dd></div>
              </dl>
              <p className="mt-3 text-caption text-text-muted">{r.remedies.caution}</p>
            </Section>

            <Section id={ids[10]} n={11} title="Numerology for wealth">
              <div className="grid gap-3 sm:grid-cols-3">
                {[['Moolaank', r.numerology.moolaank], ['Bhagyank', r.numerology.bhagyank], [`Personal year ${r.numerology.personalYear.year}`, r.numerology.personalYear]].map(([l, v]: any) => (
                  <div key={l} className="rounded-lg border border-border bg-surface/70 p-4"><p className="text-caption uppercase tracking-[0.14em] text-text-muted">{l}</p><p className="mt-1 font-display text-[24px] text-text-primary">{v.number}</p><p className="text-caption text-text-secondary">{v.planet}: {v.trait}</p></div>
                ))}
              </div>
            </Section>

            <Section id={ids[11]} n={12} title="Action plan">
              <ol className="list-decimal space-y-2 pl-5 text-body text-text-secondary marker:text-brand-gold">{r.actionPlan.map((a: string) => <li key={a}>{a}</li>)}</ol>
            </Section>
          </div>

          <div className="mt-12 rounded-xl border border-border bg-surface/70 p-6 print:hidden">
            <p className="flex items-center gap-2 text-small font-medium text-text-primary"><SparkleIcon className="h-4 w-4 text-brand-accent" /> Follow up with the AI Astrologer</p>
            <button type="button" onClick={() => onAsk('When is my best period for financial growth?')} className="mt-3 rounded-lg border border-border bg-bg/40 px-4 py-3 text-left font-display text-[16px] text-text-primary hover:border-brand-accentBorder hover:bg-surface-elevated">When is my best period for financial growth?</button>
          </div>
          <p className="mt-6 text-caption text-text-muted">{r.disclaimer}</p>
        </div>
      )}
    </section>
  );
}
