import { describe, expect, it } from 'vitest';
import { horoscope, overviewAllSigns, GOCHARA_GOOD } from './index';
import { vratCalendar } from './calendar';
import { wealthReport } from '../calculators/wealthReport';

const DELHI = [28.7041, 77.1025, 'Asia/Kolkata'] as const;

describe('Rashi horoscopes (Gochara)', () => {
  it('daily: every planet is counted from the Moon sign and areas are 1-5', () => {
    const h: any = horoscope('Taurus', 'daily', '2026-12-22');
    expect(h.transits).toHaveLength(9);
    for (const t of h.transits) expect(t.good).toBe(GOCHARA_GOOD[t.body as keyof typeof GOCHARA_GOOD].includes(t.house));
    for (const a of Object.values(h.areas) as { score: number }[]) expect(a.score).toBeGreaterThanOrEqual(1);
    expect(h.overview.length).toBeGreaterThan(1);
    expect(h.sign).toMatchObject({ rashi: 'Vrishabha', rulingPlanet: 'Venus' });
    expect(h.sign.element).toBeTruthy();
  });
  it('yearly 2027 records Saturn entering Aries (early June) and stepping back in October', () => {
    const h: any = horoscope('Taurus', 'yearly', '2027-01-01');
    const sat = h.keyDates.filter((k: any) => k.body === 'Saturn').map((k: any) => `${k.date.slice(0, 7)} ${k.sign}`);
    expect(sat).toContain('2027-06 Aries');
    expect(sat).toContain('2027-10 Pisces');
  });
  it('overview covers all 12 signs', () => {
    expect(overviewAllSigns('monthly', '2026-12-01')).toHaveLength(12);
  });
});

describe('vrat calendar (checked against published dates, Delhi)', () => {
  it('Pausha Putrada Ekadashi 10 Jan 2025 and Makar Sankranti 14 Jan 2025', () => {
    const c = vratCalendar(2025, ...DELHI);
    expect(c.find((d) => d.date === '2025-01-10')).toMatchObject({ kind: 'Ekadashi', lunarMonth: 'Pausha', paksha: 'Shukla' });
    expect(c.find((d) => d.name === 'Makar Sankranti')?.date).toBe('2025-01-14');
  });
  it('Diwali Amavasya 1 Nov 2024 in Ashwin (amanta)', () => {
    expect(vratCalendar(2024, ...DELHI).find((d) => d.date === '2024-11-01')).toMatchObject({ kind: 'Amavasya', lunarMonth: 'Ashwin' });
  });
  it('2026 has Adhik Jyeshtha and 13 Purnimas', () => {
    const c = vratCalendar(2026, ...DELHI);
    expect(c.some((d) => d.lunarMonth === 'Adhik Jyeshtha')).toBe(true);
    expect(c.filter((d) => d.kind === 'Purnima')).toHaveLength(13);
    expect(c.filter((d) => d.kind === 'Sankranti')).toHaveLength(12);
  });
});

describe('wealth report', () => {
  const P = { birthDate: '1950-09-17', birthTime: '11:00', latitude: 23.7853, longitude: 72.6408, timezone: 'Asia/Kolkata' };
  it('scores are 0-100 and the life map covers the dasha cycle', () => {
    const r = wealthReport(P, new Date('2026-12-22'));
    for (const v of Object.values(r.scores)) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(100);
    expect(r.lifeMap).toHaveLength(9);
    expect(r.lifeMap.filter((l) => l.current)).toHaveLength(1);
    expect(r.houses.map((h) => h.house)).toEqual([2, 11, 9, 10, 5]);
    expect(r.actionPlan.length).toBeGreaterThanOrEqual(4);
    expect(r.remedies.mantra).toMatch(/^Om /);
  });
});
