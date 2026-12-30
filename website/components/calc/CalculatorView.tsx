'use client';

import { useEffect, useState } from 'react';
import { profile, runCalculator, type ApiError, type CalcPerson } from '@/lib/api';
import { useSession } from '@/lib/session';
import { BIRTHPLACES } from '@/lib/birthplaces';
import { CALCULATORS, CATEGORIES } from '@/lib/calculators';
import { FormError, Spinner, inputCls, labelCls } from '@/components/ui/Dialog';
import { SparkleIcon } from '@/components/ui/Icons';
import { BirthFields, draftToPerson, emptyDraft, placeIndexFor, usePlaces, type BirthDraft } from './BirthFields';
import { CalcIcon } from './CalcIcon';
import { Result } from './Results';

const DELHI = String(BIRTHPLACES.findIndex((p) => p.city === 'Delhi' || p.city === 'New Delhi'));
const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function CalculatorView({ id, onAsk }: { id: string; onAsk: (q: string) => void }) {
  const calc = CALCULATORS.find((c) => c.id === id)!;
  const cat = CATEGORIES.find((c) => c.id === calc.category)!;
  const { token } = useSession();
  const places = usePlaces();

  const [a, setA] = useState<BirthDraft>(emptyDraft);
  const [b, setB] = useState<BirthDraft>(emptyDraft);
  const [pDate, setPDate] = useState(todayLocal);
  const [pPlace, setPPlace] = useState(DELHI === '-1' ? '' : DELHI);
  const [saved, setSaved] = useState<BirthDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ id: string; data: any; tz: string } | null>(null);

  // Signed-in visitors can fill the form from their saved birth details.
  useEffect(() => {
    if (!token) return setSaved(null);
    profile
      .get(token)
      .then((p) => setSaved({ name: '', date: p.birthDate, time: p.birthTime?.slice(0, 5) ?? '', unknownTime: !p.birthTime, place: placeIndexFor(p.birthPlace) }))
      .catch(() => setSaved(null));
  }, [token]);

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [id]);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    let body: unknown;
    let tz = 'Asia/Kolkata';
    if (calc.input === 'person') {
      const p = draftToPerson(a);
      if (!p) return setError('Please add a date, time (or tick "I don’t know") and place of birth.');
      body = { person: p };
      tz = p.timezone;
    } else if (calc.input === 'pair') {
      const pa = draftToPerson(a);
      const pb = draftToPerson(b);
      if (!pa || !pb) return setError('Please add birth details for both people.');
      body = { a: { ...pa, name: pa.name ?? 'Person 1' }, b: { ...pb, name: pb.name ?? 'Person 2' } };
    } else if (calc.input === 'panchang') {
      if (!pDate || pPlace === '') return setError('Please choose a date and city.');
      const pl = BIRTHPLACES[Number(pPlace)];
      body = { date: pDate, latitude: pl.latitude, longitude: pl.longitude, timezone: pl.timezone };
      tz = pl.timezone;
    } else {
      if (!a.date) return setError('Please add your date of birth.');
      body = { birthDate: a.date, name: a.name.trim() || null };
    }
    setBusy(true);
    try {
      const data = await runCalculator(calc.id, body);
      setResult({ id: calc.id, data, tz });
      setTimeout(() => document.getElementById('calc-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  const canUseSaved = saved && (calc.input === 'person' || calc.input === 'pair' || calc.input === 'date');

  return (
    <section aria-labelledby="calc-title" className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <a href="#calculators" className="text-caption font-medium uppercase tracking-[0.2em] text-text-muted hover:text-text-secondary">
        Calculators / {cat.label}
      </a>
      <div className="mt-4 flex items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border" style={{ borderColor: `color-mix(in srgb, ${cat.tint} 40%, transparent)`, background: `color-mix(in srgb, ${cat.tint} 12%, transparent)`, color: cat.tint }}>
          <CalcIcon id={calc.id} />
        </span>
        <div>
          <h1 id="calc-title" className="font-display text-[30px] leading-[36px] text-text-primary sm:text-[38px] sm:leading-[44px]">{calc.title}</h1>
          <p className="mt-2 max-w-2xl text-body text-text-secondary">{calc.summary}</p>
        </div>
      </div>

      <form onSubmit={run} className="mt-8 rounded-xl border border-border bg-surface/80 p-5 sm:p-7" noValidate>
        {canUseSaved ? (
          <button
            type="button"
            onClick={() => setA(saved!)}
            className="mb-5 inline-flex items-center gap-2 rounded-pill border border-brand-accentBorder bg-brand-accentMuted px-4 py-2 text-small font-medium text-brand-highlight hover:brightness-110"
          >
            Use my saved birth details
          </button>
        ) : null}

        {calc.input === 'person' ? <BirthFields idPrefix="ca" value={a} onChange={setA} /> : null}
        {calc.input === 'date' ? <BirthFields idPrefix="ca" value={a} onChange={setA} dateOnly withName /> : null}
        {calc.input === 'pair' ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <fieldset>
              <legend className="mb-3 font-display text-[18px] text-text-primary">Person 1</legend>
              <BirthFields idPrefix="pa" value={a} onChange={setA} withName />
            </fieldset>
            <fieldset>
              <legend className="mb-3 font-display text-[18px] text-text-primary">Person 2</legend>
              <BirthFields idPrefix="pb" value={b} onChange={setB} withName />
            </fieldset>
          </div>
        ) : null}
        {calc.input === 'panchang' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pc-date" className={labelCls}>Date</label>
              <input id="pc-date" type="date" value={pDate} onChange={(e) => setPDate(e.target.value)} className={`${inputCls} [color-scheme:dark]`} />
            </div>
            <div>
              <label htmlFor="pc-place" className={labelCls}>City</label>
              <select id="pc-place" value={pPlace} onChange={(e) => setPPlace(e.target.value)} className={`${inputCls} appearance-none`}>
                <option value="" disabled>Choose a city</option>
                {places.map((p) => (
                  <option key={p.i} value={p.i}>{p.label}</option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        <div className="mt-5">
          <FormError message={error} />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-cta font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:opacity-60 sm:w-auto sm:px-8"
        >
          {busy ? <Spinner /> : null}
          Calculate
        </button>
        <p className="mt-3 text-caption text-text-muted">Free, no account needed. Details are used only for this calculation and are not saved.</p>
      </form>

      {result && result.id === calc.id ? (
        <div id="calc-result" className="mt-10 scroll-mt-20" aria-live="polite">
          <Result id={calc.id} data={result.data} tz={result.tz} />
          <div className="mt-10 rounded-xl border border-border bg-surface/70 p-6">
            <p className="flex items-center gap-2 text-small font-medium text-text-primary">
              <SparkleIcon className="h-4 w-4 text-brand-accent" /> Go further with the AI Astrologer
            </p>
            <p className="mt-1 text-small text-text-secondary">It answers from the birth details saved on your account.</p>
            <button
              type="button"
              onClick={() => onAsk(calc.ask)}
              className="mt-4 w-full rounded-lg border border-border bg-bg/40 px-4 py-3 text-left font-display text-[16px] text-text-primary transition-colors hover:border-brand-accentBorder hover:bg-surface-elevated sm:w-auto"
            >
              {calc.ask}
            </button>
          </div>
          <p className="mt-6 text-caption text-text-muted">
            Calculated with sidereal (Lahiri) positions and whole-sign houses. For reflection and cultural interest, not a substitute for professional advice.
          </p>
        </div>
      ) : null}
    </section>
  );
}
