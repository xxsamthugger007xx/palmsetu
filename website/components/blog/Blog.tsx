'use client';

import { useMemo, useState } from 'react';
import { ARTICLES } from '@/lib/blog';
import { BIRTHPLACES } from '@/lib/birthplaces';
import { ArrowIcon } from '@/components/ui/Icons';
import { inputCls, labelCls } from '@/components/ui/Dialog';
import { usePlaces } from '@/components/calc/BirthFields';
import { Crumb, ErrorNote, Loading, useContent } from '@/components/horoscopes/shared';

const fmtLong = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const THIS_YEAR = new Date().getFullYear();
const KINDS = ['Ekadashi', 'Purnima', 'Amavasya', 'Sankranti'] as const;

export function BlogIndex() {
  const [tag, setTag] = useState('All');
  const tags = ['All', ...Array.from(new Set(ARTICLES.map((a) => a.tag)))];
  const list = ARTICLES.filter((a) => tag === 'All' || a.tag === tag);
  return (
    <section aria-labelledby="blog-title" className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Crumb items={[{ label: 'Palm Setu' }, { label: 'Blog & calendar' }]} />
      <h1 id="blog-title" className="mt-3 font-display text-[36px] leading-[42px] text-text-primary sm:text-[52px] sm:leading-[58px]">Blog & vrat calendar</h1>
      <p className="mt-4 max-w-2xl text-body text-text-secondary">Plain-language guides to Vedic astrology, and fasting dates calculated for your city.</p>

      <h2 className="mt-10 font-display text-title text-text-primary">Vrat calendar {THIS_YEAR + (new Date().getMonth() === 11 ? 1 : 0)}</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {KINDS.map((k) => (
          <li key={k}>
            <a href={`#calendar-${THIS_YEAR + (new Date().getMonth() === 11 ? 1 : 0)}-${k.toLowerCase()}`} className="flex h-full flex-col rounded-lg border border-brand-goldBorder bg-[rgba(242,190,92,0.05)] p-5 hover:brightness-110">
              <span className="font-display text-[19px] text-text-primary">{k} dates</span>
              <span className="mt-1 text-small text-text-secondary">{k === 'Sankranti' ? 'The Sun’s 12 ingresses' : k === 'Ekadashi' ? 'Both fortnights, with lunar month' : 'Full list with lunar month'}</span>
              <span className="mt-3 inline-flex items-center gap-2 text-caption font-medium uppercase tracking-[0.18em] text-brand-gold">Open <ArrowIcon className="h-4 w-4" /></span>
            </a>
          </li>
        ))}
      </ul>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-title text-text-primary">Articles</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter articles">
          {tags.map((t) => (
            <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)} className={`rounded-pill border px-3 py-1 text-small ${tag === t ? 'border-brand-accentBorder bg-brand-accentMuted text-text-primary' : 'border-border text-text-secondary hover:text-text-primary'}`}>{t}</button>
          ))}
        </div>
      </div>
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {list.map((a) => (
          <li key={a.slug}>
            <a href={`#blog-${a.slug}`} className="group flex h-full flex-col rounded-xl border border-border bg-surface/80 p-6 hover:border-brand-accentBorder">
              <span className="text-caption uppercase tracking-[0.16em] text-brand-accent">{a.tag} · {a.minutes} min read</span>
              <span className="mt-2 font-display text-[21px] leading-[27px] text-text-primary">{a.title}</span>
              <span className="mt-2 flex-1 text-small text-text-secondary">{a.summary}</span>
              <span className="mt-4 inline-flex items-center gap-2 text-caption font-medium uppercase tracking-[0.18em] text-text-secondary group-hover:text-text-primary">Read <ArrowIcon className="h-4 w-4" /></span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ArticleView({ slug, onAsk }: { slug: string; onAsk: (q: string) => void }) {
  const a = ARTICLES.find((x) => x.slug === slug);
  if (!a) return <p className="p-10 text-text-secondary">Article not found.</p>;
  const more = ARTICLES.filter((x) => x.slug !== slug).slice(0, 3);
  return (
    <article aria-labelledby="art-title" className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <Crumb items={[{ label: 'Blog', href: '#blog' }, { label: a.tag }]} />
      <h1 id="art-title" className="mt-4 font-display text-[34px] leading-[40px] text-text-primary sm:text-[44px] sm:leading-[50px]">{a.title}</h1>
      <p className="mt-3 text-caption text-text-muted">Palm Setu · {fmtLong(a.date)} · {a.minutes} min read</p>
      <p className="mt-6 text-[19px] leading-[30px] text-text-primary">{a.summary}</p>
      <div className="mt-8 space-y-8">
        {a.sections.map((s, i) => (
          <section key={i}>
            {s.heading ? <h2 className="mb-3 font-display text-[24px] leading-[30px] text-text-primary">{s.heading}</h2> : null}
            <div className="space-y-4 text-[17px] leading-[28px] text-text-secondary">{s.body.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}</div>
          </section>
        ))}
      </div>
      <div className="mt-10 flex flex-col gap-3 rounded-xl border border-border bg-surface/70 p-6 sm:flex-row sm:items-center sm:justify-between">
        {a.calculator ? <a href={`#calc-${a.calculator.id}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-pill bg-cta px-5 text-small font-medium text-white hover:brightness-110">{a.calculator.label} <ArrowIcon className="h-4 w-4" /></a> : null}
        <button type="button" onClick={() => onAsk(`How does this apply to my chart: ${a.title.toLowerCase()}?`)} className="text-small font-medium text-brand-accent hover:text-brand-highlight">Ask the AI Astrologer how this applies to you</button>
      </div>
      <p className="mt-6 text-caption text-text-muted">For reflection and cultural interest. Not a substitute for professional advice.</p>
      <h2 className="mt-12 font-display text-title text-text-primary">More to read</h2>
      <ul className="mt-4 space-y-2">{more.map((m) => <li key={m.slug}><a href={`#blog-${m.slug}`} className="flex items-center justify-between rounded-lg border border-border bg-surface/70 px-4 py-3 text-small text-text-primary hover:border-brand-accentBorder">{m.title}<ArrowIcon className="h-4 w-4 text-text-muted" /></a></li>)}</ul>
    </article>
  );
}

type Day = { date: string; kind: string; name: string; lunarMonth: string | null; paksha: string | null; detail: string };

export function CalendarView({ year, kind }: { year: number; kind: string | null }) {
  const places = usePlaces();
  const delhi = String(BIRTHPLACES.findIndex((p) => p.city === 'Delhi'));
  const [place, setPlace] = useState(delhi);
  const [k, setK] = useState<string>(kind ? kind.charAt(0).toUpperCase() + kind.slice(1) : 'All');
  const pl = BIRTHPLACES[Number(place)];
  const { data, error, loading } = useContent<{ year: number; days: Day[] }>(`/calendar/${year}?lat=${pl.latitude}&lon=${pl.longitude}&tz=${encodeURIComponent(pl.timezone)}`);
  const days = useMemo(() => (data?.days ?? []).filter((d) => k === 'All' || d.kind === k), [data, k]);
  const today = new Date().toISOString().slice(0, 10);
  const next = days.find((d) => d.date >= today);

  return (
    <section aria-labelledby="cal-title" className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <Crumb items={[{ label: 'Blog & calendar', href: '#blog' }, { label: `Calendar ${year}` }]} />
      <h1 id="cal-title" className="mt-3 font-display text-[32px] leading-[38px] text-text-primary sm:text-[42px] sm:leading-[48px]">{k === 'All' ? 'Vrat calendar' : `${k} dates`} {year}</h1>
      <p className="mt-3 max-w-2xl text-body text-text-secondary">Calculated for your city from the Sun and Moon positions at local sunrise. Lunar months are amanta (new moon to new moon).</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="cal-place" className={labelCls}>City</label>
          <select id="cal-place" value={place} onChange={(e) => setPlace(e.target.value)} className={`${inputCls} appearance-none`}>
            {places.map((p) => <option key={p.i} value={p.i}>{p.label}</option>)}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <a href={`#calendar-${year - 1}-${k.toLowerCase()}`} className="flex h-12 flex-1 items-center justify-center rounded-lg border border-border text-small text-text-secondary hover:text-text-primary">{year - 1}</a>
          <a href={`#calendar-${year + 1}-${k.toLowerCase()}`} className="flex h-12 flex-1 items-center justify-center rounded-lg border border-border text-small text-text-secondary hover:text-text-primary">{year + 1}</a>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter">
        {['All', ...KINDS].map((x) => <button key={x} type="button" aria-pressed={k === x} onClick={() => setK(x)} className={`rounded-pill border px-3.5 py-1.5 text-small ${k === x ? 'border-brand-goldBorder bg-brand-goldMuted text-brand-gold' : 'border-border text-text-secondary hover:text-text-primary'}`}>{x}</button>)}
      </div>
      {error ? <div className="mt-6"><ErrorNote message={error} /></div> : null}
      {loading && !data ? <Loading label="Calculating the year..." /> : null}
      {next ? <p className="mt-6 rounded-lg border border-brand-goldBorder bg-[rgba(242,190,92,0.06)] px-4 py-3 text-small text-text-primary">Next: <span className="font-medium">{next.name}</span> on {fmtLong(next.date)}{next.lunarMonth ? `, ${next.lunarMonth} month` : ''}.</p> : null}
      <ul className={`mt-6 divide-y divide-border-subtle overflow-hidden rounded-lg border border-border bg-surface/70 ${loading ? 'opacity-60' : ''}`}>
        {days.map((d) => (
          <li key={d.date + d.name} className={`flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-start sm:gap-4 ${d.date === today ? 'bg-brand-accentMuted' : ''}`}>
            <span className="w-40 shrink-0 font-medium text-text-primary">{fmtLong(d.date)}</span>
            <span className="flex-1">
              <span className="text-text-primary">{d.name}</span>
              {d.lunarMonth ? <span className="text-text-muted"> · {d.lunarMonth}</span> : null}
              <span className="block text-caption text-text-muted">{d.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-caption text-text-muted">Uses the sunrise (udaya tithi) rule. Local almanacs and traditions (Smarta or Vaishnava) can differ by a day where a tithi is skipped or spans two sunrises.</p>
    </section>
  );
}
