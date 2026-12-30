'use client';

import Image from 'next/image';
import { useId, useMemo, useState } from 'react';
import type { Gender } from '@/lib/api';
import { BIRTHPLACES } from '@/lib/birthplaces';
import { IMAGES } from '@/lib/images';
import { FormError, Spinner, inputCls } from '@/components/ui/Dialog';
import { CheckIcon } from '@/components/ui/Icons';

// Steps 2 and 3 of sign-up: name and gender, then birth details. Both save to
// the same server records the app's onboarding uses (/astrology/identity and
// /astrology/profile), so the account is set up identically on web and app.

export const fieldLabel = 'mb-2 block font-mono text-[11px] uppercase tracking-[0.22em] text-text-muted';
const primaryBtn =
  'flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-cta font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40';

export function StepProgress({ step, total, label }: { step: number; total: number; label: string }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <span>{label}</span>
        <span>
          Step {step} of {total}
        </span>
      </div>
      <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-[3px] flex-1 rounded-full ${i < step ? 'bg-cta' : 'bg-border'}`} />
        ))}
      </div>
    </div>
  );
}

export function OnboardingAside() {
  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden bg-[radial-gradient(120%_80%_at_0%_0%,rgba(106,90,240,0.28),transparent_60%)] p-8">
      <div>
        <div className="flex items-center gap-3">
          <Image src={IMAGES.icon} alt="" width={40} height={40} className="rounded-md" />
          <span className="font-display text-[22px] text-text-primary">Palm Setu</span>
        </div>
        <p className="mt-8 font-display text-[32px] leading-[38px] text-text-primary">
          Answers from <span className="text-brand-highlight">your own</span> chart
        </p>
      </div>
      <ul className="mt-10 space-y-4 text-small text-text-secondary">
        {[
          'Readings saved to your account, on the web and in the app',
          'Your first AI Astrologer question is free',
          'Horoscopes, calculators and the Library stay free',
        ].map((t) => (
          <li key={t} className="flex gap-3">
            <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

const GENDERS: { id: Gender; label: string }[] = [
  { id: 'woman', label: 'Female' },
  { id: 'man', label: 'Male' },
  { id: 'non-binary', label: 'Non-binary' },
  { id: 'prefer-not-to-say', label: 'Prefer not to say' },
];

export function AboutStep({
  initialName,
  initialGender,
  busy,
  error,
  onSubmit,
}: {
  initialName: string;
  initialGender: Gender | null;
  busy: boolean;
  error: string | null;
  onSubmit: (name: string, gender: Gender) => void;
}) {
  const [name, setName] = useState(initialName);
  const [gender, setGender] = useState<Gender | null>(initialGender);
  const valid = name.trim().length > 0 && gender !== null;
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit(name.trim(), gender!);
      }}
    >
      <div>
        <label htmlFor="ob-name" className={fieldLabel}>
          Name
        </label>
        <input id="ob-name" autoComplete="name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={inputCls} />
      </div>
      <fieldset>
        <legend className={fieldLabel}>Gender</legend>
        <div className="flex flex-wrap gap-2">
          {GENDERS.map((g) => (
            <label key={g.id} className="cursor-pointer">
              <input type="radio" name="ob-gender" value={g.id} checked={gender === g.id} onChange={() => setGender(g.id)} className="peer sr-only" />
              <span className="flex h-11 items-center rounded-pill border border-border px-4 text-small text-text-secondary transition-colors hover:text-text-primary peer-checked:border-brand-accent peer-checked:bg-brand-accentMuted peer-checked:text-text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-brand-accent">
                {g.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <FormError message={error} />
      <div>
        <button type="submit" disabled={!valid || busy} className={primaryBtn}>
          {busy ? <Spinner /> : null}
          Continue
        </button>
        <p className="mt-3 text-center font-mono text-[10.5px] uppercase tracking-[0.18em] text-text-muted">You can change this later</p>
      </div>
    </form>
  );
}

export type BirthInput = { date: string; time: string | null; placeIndex: number };

function PlacePicker({ value, onChange }: { value: number | null; onChange: (i: number | null) => void }) {
  const listId = useId();
  const [query, setQuery] = useState(value !== null ? `${BIRTHPLACES[value].city}, ${BIRTHPLACES[value].country}` : '');
  const [openList, setOpenList] = useState(false);
  const [active, setActive] = useState(0);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = BIRTHPLACES.map((p, i) => ({ i, label: `${p.city}, ${p.country}` }));
    const hits = q ? all.filter((p) => p.label.toLowerCase().includes(q)) : all;
    return hits
      .sort((a, b) => Number(!a.label.toLowerCase().startsWith(q)) - Number(!b.label.toLowerCase().startsWith(q)) || a.label.localeCompare(b.label))
      .slice(0, 8);
  }, [query]);

  const choose = (i: number) => {
    onChange(i);
    setQuery(`${BIRTHPLACES[i].city}, ${BIRTHPLACES[i].country}`);
    setOpenList(false);
  };

  return (
    <div className="relative">
      <svg viewBox="0 0 20 20" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" aria-hidden="true">
        <path d="M10 18s6-5.2 6-10a6 6 0 1 0-12 0c0 4.8 6 10 6 10z" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="10" cy="8" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <input
        id="ob-place"
        role="combobox"
        aria-expanded={openList && matches.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={openList && matches[active] ? `${listId}-${matches[active].i}` : undefined}
        autoComplete="off"
        value={query}
        placeholder="Search your birth city"
        onChange={(e) => {
          setQuery(e.target.value);
          onChange(null);
          setOpenList(true);
          setActive(0);
        }}
        onFocus={() => setOpenList(true)}
        onBlur={() => setTimeout(() => setOpenList(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpenList(true);
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && openList && matches[active]) {
            e.preventDefault();
            choose(matches[active].i);
          } else if (e.key === 'Escape') {
            setOpenList(false);
          }
        }}
        className={`${inputCls} pl-11`}
      />
      {openList && matches.length > 0 ? (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-64 overflow-auto rounded-lg border border-brand-accentBorder bg-[#141a30] py-1 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
          {matches.map((m, k) => (
            <li
              key={m.i}
              id={`${listId}-${m.i}`}
              role="option"
              aria-selected={k === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(m.i);
              }}
              onMouseEnter={() => setActive(k)}
              className={`cursor-pointer px-4 py-2.5 text-small ${k === active ? 'bg-brand-accentMuted text-text-primary' : 'text-text-secondary'}`}
            >
              {m.label}
            </li>
          ))}
        </ul>
      ) : null}
      {openList && query.trim() && matches.length === 0 ? (
        <p className="mt-2 text-caption text-text-muted">No match. Choose the nearest larger city.</p>
      ) : null}
    </div>
  );
}

export function BirthStep({ busy, error, onSubmit }: { busy: boolean; error: string | null; onSubmit: (b: BirthInput) => void }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [unknownTime, setUnknownTime] = useState(false);
  const [place, setPlace] = useState<number | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const valid = Boolean(date) && date <= today && (unknownTime || Boolean(time)) && place !== null;
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onSubmit({ date, time: unknownTime ? null : time, placeIndex: place! });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="ob-date" className={fieldLabel}>
            Date of birth
          </label>
          <input id="ob-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} [color-scheme:dark]`} />
        </div>
        <div>
          <label htmlFor="ob-time" className={fieldLabel}>
            Time of birth
          </label>
          <input
            id="ob-time"
            type="time"
            disabled={unknownTime}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={`${inputCls} [color-scheme:dark] disabled:opacity-40`}
          />
        </div>
      </div>
      <label className="flex cursor-pointer items-center gap-2.5 text-small text-text-secondary">
        <input type="checkbox" checked={unknownTime} onChange={(e) => setUnknownTime(e.target.checked)} className="h-4 w-4 accent-[#6A5AF0]" />
        I don&apos;t know my time of birth
      </label>
      {unknownTime ? (
        <p className="-mt-2 text-caption text-text-muted">That is fine. Most readings still work; the rising sign, houses and exact dasha dates need a birth time.</p>
      ) : null}
      <div>
        <label htmlFor="ob-place" className={fieldLabel}>
          Place of birth
        </label>
        <PlacePicker value={place} onChange={setPlace} />
      </div>
      <FormError message={error} />
      <div className="pt-1">
        <button type="submit" disabled={!valid || busy} className={primaryBtn}>
          {busy ? <Spinner /> : null}
          See my chart
        </button>
        <p className="mt-3 text-center font-mono text-[10.5px] uppercase tracking-[0.18em] text-text-muted">You can refine these any time</p>
      </div>
    </form>
  );
}
