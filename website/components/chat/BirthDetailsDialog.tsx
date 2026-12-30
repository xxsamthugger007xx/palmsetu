'use client';

import { useMemo, useState } from 'react';
import { profile, type ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { BIRTHPLACES } from '@/lib/birthplaces';
import { Dialog, FormError, Spinner, inputCls, labelCls } from '@/components/ui/Dialog';

/** Saves the visitor's birth details to their account via PUT /astrology/profile, exactly like app onboarding. */
export function BirthDetailsDialog({
  open,
  onClose,
  onSaved,
  forQuestion,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  /** Set when a question is waiting to be asked; changes the copy and offers a skip. */
  forQuestion?: string | null;
}) {
  const { token, expire } = useSession();
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [unknownTime, setUnknownTime] = useState(false);
  const [placeIdx, setPlaceIdx] = useState<string>('');
  const [system, setSystem] = useState<'vedic' | 'western'>('vedic');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const places = useMemo(
    () => BIRTHPLACES.map((p, i) => ({ i, label: `${p.city}, ${p.country}` })).sort((a, b) => a.label.localeCompare(b.label)),
    [],
  );
  const today = new Date().toISOString().slice(0, 10);
  const valid = Boolean(date) && date <= today && (unknownTime || Boolean(time)) && placeIdx !== '';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !valid) return;
    const p = BIRTHPLACES[Number(placeIdx)];
    setBusy(true);
    setError(null);
    try {
      await profile.save(token, {
        birthDate: date,
        birthTime: unknownTime ? null : time,
        birthPlace: `${p.city}, ${p.country}`,
        latitude: p.latitude,
        longitude: p.longitude,
        timezone: p.timezone,
        preferredSystem: system,
      });
      onSaved();
      onClose();
    } catch (err) {
      const e2 = err as ApiError;
      if (e2.status === 401) expire();
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Your birth details"
      description={
        forQuestion
          ? 'Add your birth details so your question is answered from your own chart, not in general terms.'
          : 'Answers are calculated from your real chart. These are saved to your account and used in the app too.'
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="bd-date" className={labelCls}>Date of birth</label>
          <input id="bd-date" type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} [color-scheme:dark]`} />
        </div>
        <div>
          <label htmlFor="bd-time" className={labelCls}>Time of birth</label>
          <input
            id="bd-time"
            type="time"
            disabled={unknownTime}
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={`${inputCls} [color-scheme:dark] disabled:opacity-40`}
          />
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-small text-text-secondary">
            <input type="checkbox" checked={unknownTime} onChange={(e) => setUnknownTime(e.target.checked)} className="h-4 w-4 accent-[#6A5AF0]" />
            I don&apos;t know my exact birth time
          </label>
        </div>
        <div>
          <label htmlFor="bd-place" className={labelCls}>Place of birth</label>
          <select id="bd-place" required value={placeIdx} onChange={(e) => setPlaceIdx(e.target.value)} className={`${inputCls} appearance-none`}>
            <option value="" disabled>Choose the nearest city</option>
            {places.map((p) => (
              <option key={p.i} value={p.i}>{p.label}</option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className={labelCls}>Astrology system</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['vedic', 'western'] as const).map((s) => (
              <label key={s} className="cursor-pointer">
                <input type="radio" name="system" value={s} checked={system === s} onChange={() => setSystem(s)} className="peer sr-only" />
                <span className="flex h-11 items-center justify-center rounded-lg border border-border text-small capitalize text-text-secondary transition-colors peer-checked:border-brand-accentBorder peer-checked:bg-brand-accentMuted peer-checked:text-text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-brand-accent">
                  {s}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <FormError message={error} />
        <button
          type="submit"
          disabled={!valid || busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-cta font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Spinner /> : null}
          {forQuestion ? 'Save and ask my question' : 'Save birth details'}
        </button>
        {forQuestion ? (
          <button type="button" onClick={onClose} className="w-full text-center text-small text-text-muted hover:text-text-secondary">
            Skip and ask without a chart
          </button>
        ) : null}
      </form>
    </Dialog>
  );
}
