import { describe, expect, it } from 'vitest';
import * as calc from './index';
import { AV_TABLE, chaldeanNameNumber, antardashas } from './advanced';
import { NADI_BY_NAKSHATRA_INDEX, GANA_BY_NAKSHATRA_INDEX } from '../matching/gunaMilan';
import { YONI_BY_NAKSHATRA_INDEX } from '../matching/gunaMilan';
import { NAKSHATRAS } from '../astrology/engine';

const P = { birthDate: '1950-09-17', birthTime: '11:00', latitude: 23.7853, longitude: 72.6408, timezone: 'Asia/Kolkata' };

describe('Ashtakavarga (Parashari tables)', () => {
  it('per-planet table sizes match the classical totals', () => {
    const sizes = Object.fromEntries(Object.entries(AV_TABLE).map(([pl, rows]) => [pl, Object.values(rows).reduce((a, r) => a + r.length, 0)]));
    expect(sizes).toEqual({ Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 });
  });
  it('Sarvashtakavarga always totals 337 bindus', () => {
    const av = calc.ashtakavarga(P);
    expect(av.total).toBe(337);
    expect(av.planetTotals).toEqual({ Sun: 48, Moon: 49, Mars: 39, Mercury: 54, Jupiter: 56, Venus: 52, Saturn: 39 });
    expect(av.houses).toHaveLength(12);
  });
});

describe('nakshatra classification tables (standard)', () => {
  const idx = (n: string) => NAKSHATRAS.indexOf(n as any);
  it('Nadi zig-zags', () => {
    for (const n of ['Ashwini', 'Ardra', 'Punarvasu', 'Uttara Phalguni', 'Hasta', 'Jyeshtha', 'Mula', 'Shatabhisha', 'Purva Bhadrapada']) expect(NADI_BY_NAKSHATRA_INDEX[idx(n)], n).toBe('Adi');
    for (const n of ['Bharani', 'Mrigashira', 'Pushya', 'Purva Phalguni', 'Chitra', 'Anuradha', 'Purva Ashadha', 'Dhanishta', 'Uttara Bhadrapada']) expect(NADI_BY_NAKSHATRA_INDEX[idx(n)], n).toBe('Madhya');
    for (const n of ['Krittika', 'Rohini', 'Ashlesha', 'Magha', 'Swati', 'Vishakha', 'Uttara Ashadha', 'Shravana', 'Revati']) expect(NADI_BY_NAKSHATRA_INDEX[idx(n)], n).toBe('Antya');
  });
  it('Gana and Yoni corrections', () => {
    expect(GANA_BY_NAKSHATRA_INDEX[idx('Ardra')]).toBe('Manushya');
    expect(GANA_BY_NAKSHATRA_INDEX[idx('Chitra')]).toBe('Rakshasa');
    expect(GANA_BY_NAKSHATRA_INDEX.filter((g) => g === 'Deva')).toHaveLength(9);
    expect(GANA_BY_NAKSHATRA_INDEX.filter((g) => g === 'Rakshasa')).toHaveLength(9);
    expect(YONI_BY_NAKSHATRA_INDEX[idx('Uttara Ashadha')]).toBe('Mongoose');
    expect(YONI_BY_NAKSHATRA_INDEX[idx('Shravana')]).toBe('Monkey');
    expect(YONI_BY_NAKSHATRA_INDEX[idx('Dhanishta')]).toBe('Lion');
    expect(YONI_BY_NAKSHATRA_INDEX[idx('Shatabhisha')]).toBe('Horse');
    expect(YONI_BY_NAKSHATRA_INDEX[idx('Purva Bhadrapada')]).toBe('Lion');
    expect(YONI_BY_NAKSHATRA_INDEX[idx('Uttara Bhadrapada')]).toBe('Cow');
  });
});

describe('deeper calculators', () => {
  it('Nakshatra Finder for a published chart (Anuradha, Deva gana, Madhya nadi, Deer yoni)', () => {
    const n = calc.nakshatra(P);
    expect(n.nakshatra).toBe('Anuradha');
    expect(n.lord).toBe('Saturn');
    expect(n.gana).toBe('Deva');
    expect(n.nadi).toBe('Madhya');
    expect(n.yoni).toBe('Deer');
    expect(n.nameSyllable).toMatch(/^N/);
  });
  it('antardashas of a full Mahadasha add up to it', () => {
    const maha = { lord: 'Venus' as const, startDate: '2000-01-01T00:00:00.000Z', endDate: new Date(Date.parse('2000-01-01') + 20 * 365.25636 * 864e5).toISOString() };
    const subs = antardashas(maha);
    expect(subs).toHaveLength(9);
    expect(subs[0].lord).toBe('Venus');
    expect(subs[0].startDate).toBe(maha.startDate);
    expect(Math.abs(Date.parse(subs[8].endDate) - Date.parse(maha.endDate))).toBeLessThan(1000);
  });
  it('dasha tree and pratyantardashas', () => {
    const d = calc.dasha(P);
    expect(d.mahadashas.every((m) => m.antardashas.length >= 1)).toBe(true);
    expect(d.pratyantardashas.length).toBeGreaterThan(0);
  });
  it('kundli reports yogas and dignities', () => {
    const k = calc.kundli(P);
    expect(Array.isArray(k.yogas)).toBe(true);
    // Mars in Scorpio (own sign) in the 1st house: Ruchaka Yoga.
    expect(k.yogas.map((y) => y.name)).toContain('Ruchaka Yoga (Pancha Mahapurusha)');
    expect(k.placements.find((p) => p.planet === 'Mars')!.dignity).toBe('own');
  });
  it('Chaldean name number', () => {
    expect(chaldeanNameNumber('Ravi')).toMatchObject({ compound: 2 + 1 + 6 + 1, number: 1 });
    expect(calc.numerology('1998-06-23', new Date('2026-12-22'), 'Ravi').name?.number).toBe(1);
  });
  it('goal-based gemstones need a birth time', () => {
    expect(calc.gemstone(P).byGoal).toHaveLength(7);
    expect(calc.gemstone({ ...P, birthTime: null }).byGoal).toBeNull();
  });
});
