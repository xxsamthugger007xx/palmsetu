'use client';

import { useEffect, useState } from 'react';
import { getContent, type ApiError } from '@/lib/api';
import { Spinner } from '@/components/ui/Dialog';

export const SIGN_ORDER = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export const SIGN_GLYPH: Record<string, string> = {
  Aries: '♈', Taurus: '♉', Gemini: '♊', Cancer: '♋', Leo: '♌', Virgo: '♍', Libra: '♎', Scorpio: '♏', Sagittarius: '♐', Capricorn: '♑', Aquarius: '♒', Pisces: '♓',
};
export const ELEMENTS = [
  { name: 'Fire', sanskrit: 'Agni', signs: ['Aries', 'Leo', 'Sagittarius'], tint: '#E7A98C', gist: 'Initiating, warm, quick to act' },
  { name: 'Earth', sanskrit: 'Prithvi', signs: ['Taurus', 'Virgo', 'Capricorn'], tint: '#7BD3A1', gist: 'Practical, steady, building over time' },
  { name: 'Air', sanskrit: 'Vayu', signs: ['Gemini', 'Libra', 'Aquarius'], tint: '#8FC4FF', gist: 'Social, curious, moving through ideas' },
  { name: 'Water', sanskrit: 'Jala', signs: ['Cancer', 'Scorpio', 'Pisces'], tint: '#A78BFA', gist: 'Feeling, intuitive, deep currents' },
];
export type Period = 'daily' | 'monthly' | 'yearly';
export const PERIODS: { id: Period; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

export function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Fetch JSON from the content API with loading and error state. */
export function useContent<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!path) return;
    let live = true;
    setLoading(true);
    setError(null);
    getContent<T>(path)
      .then((d) => live && setData(d))
      .catch((e: ApiError) => live && setError(e.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [path]);
  return { data, error, loading };
}

export function Loading({ label = 'Loading...' }: { label?: string }) {
  return (
    <p className="flex items-center gap-2 py-10 text-small text-text-muted">
      <Spinner /> {label}
    </p>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return <p role="alert" className="rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-small text-[#F0A8A3]">{message}</p>;
}

export function Stars({ n, label }: { n: number; label: string }) {
  return (
    <span role="img" aria-label={`${label}: ${n} out of 5`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
          <path d="M10 1.8l2.47 5.3 5.8.68-4.29 3.96 1.15 5.73L10 14.6l-5.13 2.87 1.15-5.73L1.73 7.78l5.8-.68z" fill={i <= n ? '#F2BE5C' : 'rgba(160,178,230,0.18)'} />
        </svg>
      ))}
    </span>
  );
}

export function Crumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <p className="text-caption font-medium uppercase tracking-[0.2em] text-text-muted">
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 ? ' / ' : ''}
          {it.href ? <a href={it.href} className="hover:text-text-secondary">{it.label}</a> : it.label}
        </span>
      ))}
    </p>
  );
}
