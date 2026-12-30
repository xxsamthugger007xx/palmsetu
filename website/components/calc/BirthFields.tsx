'use client';

import { useMemo } from 'react';
import { BIRTHPLACES } from '@/lib/birthplaces';
import type { CalcPerson } from '@/lib/api';
import { inputCls, labelCls } from '@/components/ui/Dialog';

export type BirthDraft = { name: string; date: string; time: string; unknownTime: boolean; place: string };
export const emptyDraft = (): BirthDraft => ({ name: '', date: '', time: '', unknownTime: false, place: '' });

export function draftToPerson(d: BirthDraft): CalcPerson | null {
  if (!d.date || d.place === '' || (!d.unknownTime && !d.time)) return null;
  const p = BIRTHPLACES[Number(d.place)];
  return {
    name: d.name.trim() || null,
    birthDate: d.date,
    birthTime: d.unknownTime ? null : d.time,
    latitude: p.latitude,
    longitude: p.longitude,
    timezone: p.timezone,
    place: `${p.city}, ${p.country}`,
  };
}

export function usePlaces() {
  return useMemo(
    () => BIRTHPLACES.map((p, i) => ({ i, label: `${p.city}, ${p.country}` })).sort((a, b) => a.label.localeCompare(b.label)),
    [],
  );
}

/** Index into BIRTHPLACES for a saved profile's place label (or '' if not in the list). */
export function placeIndexFor(label: string | null | undefined): string {
  if (!label) return '';
  const i = BIRTHPLACES.findIndex((p) => `${p.city}, ${p.country}` === label);
  return i >= 0 ? String(i) : '';
}

export function BirthFields({
  idPrefix,
  value,
  onChange,
  withName,
  dateOnly,
}: {
  idPrefix: string;
  value: BirthDraft;
  onChange: (v: BirthDraft) => void;
  withName?: boolean;
  dateOnly?: boolean;
}) {
  const places = usePlaces();
  const today = new Date().toISOString().slice(0, 10);
  const set = (patch: Partial<BirthDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {withName ? (
        <div className="sm:col-span-2">
          <label htmlFor={`${idPrefix}-name`} className={labelCls}>{dateOnly ? 'Full name (optional, for your name number)' : 'Name (optional)'}</label>
          <input id={`${idPrefix}-name`} value={value.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} className={inputCls} />
        </div>
      ) : null}
      <div>
        <label htmlFor={`${idPrefix}-date`} className={labelCls}>Date of birth</label>
        <input id={`${idPrefix}-date`} type="date" min="1900-01-01" max={today} value={value.date} onChange={(e) => set({ date: e.target.value })} className={`${inputCls} [color-scheme:dark]`} />
      </div>
      {!dateOnly ? (
        <>
          <div>
            <label htmlFor={`${idPrefix}-time`} className={labelCls}>Time of birth</label>
            <input id={`${idPrefix}-time`} type="time" disabled={value.unknownTime} value={value.time} onChange={(e) => set({ time: e.target.value })} className={`${inputCls} [color-scheme:dark] disabled:opacity-40`} />
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-caption text-text-secondary">
              <input type="checkbox" checked={value.unknownTime} onChange={(e) => set({ unknownTime: e.target.checked })} className="h-4 w-4 accent-[#6A5AF0]" />
              I don&apos;t know the exact time
            </label>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${idPrefix}-place`} className={labelCls}>Place of birth</label>
            <select id={`${idPrefix}-place`} value={value.place} onChange={(e) => set({ place: e.target.value })} className={`${inputCls} appearance-none`}>
              <option value="" disabled>Choose the nearest city</option>
              {places.map((p) => (
                <option key={p.i} value={p.i}>{p.label}</option>
              ))}
            </select>
          </div>
        </>
      ) : null}
    </div>
  );
}
