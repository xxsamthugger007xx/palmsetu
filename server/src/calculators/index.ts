// Public astrology calculators (the website's "Calculators" section).
//
// Every result here is computed from the same engine the app's readings use
// (astrology/engine.ts: astronomy-engine ephemeris + Lahiri ayanamsa,
// whole-sign houses, Vimshottari dasha; matching/: Ashtakoota Guna Milan,
// Bhava/Graha Milan, doshas; gemstone/: Rashi-lord rule). This file only
// combines those functions and adds three small, standard calculations the
// engine did not have yet: Shani Sade Sati/Dhaiya transit windows, Kaal Sarp
// Dosha, and the five Panchang limbs (tithi, nakshatra, yoga, karana, vara).
// Nothing is stored and nothing is random.

import * as Astronomy from 'astronomy-engine';
import {
  birthInstantUtc, computeKundli, computeNatalSummary, computeCurrentMahadasha, eclipticLongitude,
  moonLongitude, nakshatraFromSidereal, siderealLongitude, sunLongitude, NAKSHATRAS, TROPICAL_SIGNS, DASHA_ORDER,
  type KundliPlanet, type TropicalSign,
} from '../astrology/engine';
import { computeDashaTimeline } from '../astrology/dashaTimeline';
import { computeRahuKaal, computeYamagandaKaal, computeGulikaKaal, computeAbhijitMuhurat } from '../astrology/panchang';
import { computeChoghadiyaWindows, sunriseSunset } from '../astrology/choghadiya';
import { SIGN_THEMES, NAKSHATRA_TRAITS } from '../astrology/signContent';
import { navamsaSignIndex } from '../matching/navamsa';
import { buildChartFacts, calculateMatch } from '../matching';
import { checkMangalDoshaForProfile } from '../matching/doshas';
import { recommendPrimaryGemstone, recommendAlternativeGemstone } from '../gemstone/recommendationEngine';
import type { BirthProfile } from '../types/astrology';
import {
  ashtakavarga as ashtakavargaCalc, antardashas, chaldeanNameNumber, detectYogas, dignity, gemstonesByGoal, nakshatraProfile,
  numberHarmony, pratyantardashas, type Placement,
} from './advanced';

export interface BirthInput {
  name?: string | null;
  birthDate: string; // YYYY-MM-DD
  birthTime: string | null; // HH:MM, null when unknown
  latitude: number;
  longitude: number;
  timezone: string; // IANA
  place?: string | null;
}

// ---------------------------------------------------------------------------
// Reference tables (classical, widely published)
// ---------------------------------------------------------------------------

export const SIGN_LORDS: Record<TropicalSign, KundliPlanet> = {
  Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon', Leo: 'Sun', Virgo: 'Mercury',
  Libra: 'Venus', Scorpio: 'Mars', Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Saturn', Pisces: 'Jupiter',
};

export const SIGN_HINDI: Record<TropicalSign, string> = {
  Aries: 'Mesha', Taurus: 'Vrishabha', Gemini: 'Mithuna', Cancer: 'Karka', Leo: 'Simha', Virgo: 'Kanya',
  Libra: 'Tula', Scorpio: 'Vrishchika', Sagittarius: 'Dhanu', Capricorn: 'Makara', Aquarius: 'Kumbha', Pisces: 'Meena',
};

const SIGN_ELEMENT: Record<TropicalSign, string> = {
  Aries: 'Fire', Leo: 'Fire', Sagittarius: 'Fire', Taurus: 'Earth', Virgo: 'Earth', Capricorn: 'Earth',
  Gemini: 'Air', Libra: 'Air', Aquarius: 'Air', Cancer: 'Water', Scorpio: 'Water', Pisces: 'Water',
};

/** Nakshatra lord in Vimshottari order (Ashwini = Ketu, Bharani = Venus, ...). */
export function nakshatraLord(index0: number): KundliPlanet {
  return DASHA_ORDER[index0 % 9];
}

const NAKSHATRA_DEITY = [
  'Ashwini Kumaras', 'Yama', 'Agni', 'Brahma', 'Soma', 'Rudra', 'Aditi', 'Brihaspati', 'Nagas',
  'Pitris', 'Bhaga', 'Aryaman', 'Savitar', 'Vishwakarma', 'Vayu', 'Indra and Agni', 'Mitra', 'Indra',
  'Nirriti', 'Apas', 'Vishwadevas', 'Vishnu', 'Vasus', 'Varuna', 'Aja Ekapada', 'Ahir Budhnya', 'Pushan',
];

const HOUSE_THEMES = [
  'self, body and outlook', 'wealth, family and speech', 'courage, siblings and communication', 'home, mother and inner peace',
  'creativity, children and learning', 'health, work and obstacles', 'partnership and marriage', 'transformation and shared resources',
  'fortune, faith and higher learning', 'career and public life', 'gains, friends and aspirations', 'expenses, rest and letting go',
];

const fmtDeg = (lon: number) => {
  const inSign = lon % 30;
  const d = Math.floor(inSign);
  const m = Math.floor((inSign - d) * 60);
  return `${d}° ${String(m).padStart(2, '0')}'`;
};

function instant(input: BirthInput): Date {
  return birthInstantUtc(input.birthDate, input.birthTime, input.timezone);
}

function asProfile(input: BirthInput, userId = 'calculator'): BirthProfile {
  return {
    userId,
    birthDate: input.birthDate,
    birthTime: input.birthTime,
    birthPlace: input.place ?? null,
    birthLatitude: input.latitude,
    birthLongitude: input.longitude,
    preferredSystem: 'vedic',
    timezone: input.timezone,
    natal: computeNatalSummary(input.birthDate, input.birthTime, input.timezone),
    updatedAt: new Date().toISOString(),
  };
}

const timeNote = (input: BirthInput) =>
  input.birthTime
    ? null
    : 'Birth time unknown: calculated for 12:00 noon. The Ascendant, houses and anything that depends on them can be wrong; Moon-based results are usually right unless the Moon changed sign that day.';

// ---------------------------------------------------------------------------
// 1-4. Birth chart instruments
// ---------------------------------------------------------------------------

function placementsFor(input: BirthInput) {
  const chart = computeKundli({ date: instant(input), latitude: input.latitude, longitude: input.longitude });
  return chart.placements.map((p) => {
    const { nakshatra, pada } = nakshatraFromSidereal(p.siderealLongitude);
    const nIdx = NAKSHATRAS.indexOf(nakshatra);
    const degInSign = p.degreeInSign.deg + p.degreeInSign.min / 60;
    const d9 = navamsaSignIndex(p.signIndex, degInSign);
    return {
      planet: p.planet,
      sign: p.sign,
      signHindi: SIGN_HINDI[p.sign],
      degree: fmtDeg(p.siderealLongitude),
      longitude: Number(p.siderealLongitude.toFixed(4)),
      house: p.house,
      nakshatra,
      pada,
      nakshatraLord: nakshatraLord(nIdx),
      signLord: SIGN_LORDS[p.sign],
      navamsaSign: TROPICAL_SIGNS[d9],
      dignity: dignity(p.planet, p.signIndex),
    };
  });
}

function asPlacements(rows: ReturnType<typeof placementsFor>): Placement[] {
  return rows.map((r) => ({ planet: r.planet, signIndex: TROPICAL_SIGNS.indexOf(r.sign), house: r.house, longitude: r.longitude }));
}

export function kundli(input: BirthInput) {
  const placements = placementsFor(input);
  const lagna = placements.find((p) => p.planet === 'Lagna')!;
  const houses = Array.from({ length: 12 }, (_, i) => {
    const signIndex = (TROPICAL_SIGNS.indexOf(lagna.sign) + i) % 12;
    const sign = TROPICAL_SIGNS[signIndex];
    return {
      house: i + 1,
      sign,
      lord: SIGN_LORDS[sign],
      theme: HOUSE_THEMES[i],
      planets: placements.filter((p) => p.planet !== 'Lagna' && p.house === i + 1).map((p) => p.planet),
    };
  });
  const dasha = computeCurrentMahadasha(
    placements.find((p) => p.planet === 'Moon')!.longitude,
    instant(input),
    new Date(),
  );
  const yogas = detectYogas(asPlacements(placements), Boolean(input.birthTime));
  return { ascendant: lagna.sign, placements, houses, currentMahadasha: dasha, yogas, note: timeNote(input) };
}

export function moonSign(input: BirthInput) {
  const date = instant(input);
  const moonSid = siderealLongitude(moonLongitude(date), date);
  const sunSid = siderealLongitude(sunLongitude(date), date);
  const sign = TROPICAL_SIGNS[Math.floor(moonSid / 30)];
  const { nakshatra, pada } = nakshatraFromSidereal(moonSid);
  const nIdx = NAKSHATRAS.indexOf(nakshatra);
  const natal = computeNatalSummary(input.birthDate, input.birthTime, input.timezone);
  return {
    moonSign: sign,
    moonSignHindi: SIGN_HINDI[sign],
    moonDegree: fmtDeg(moonSid),
    signLord: SIGN_LORDS[sign],
    element: SIGN_ELEMENT[sign],
    theme: SIGN_THEMES[sign],
    nakshatra,
    pada,
    nakshatraLord: nakshatraLord(nIdx),
    nakshatraDeity: NAKSHATRA_DEITY[nIdx],
    nakshatraTrait: NAKSHATRA_TRAITS[nakshatra] ?? null,
    sunSignVedic: TROPICAL_SIGNS[Math.floor(sunSid / 30)],
    sunSignWestern: natal.sunSignTropical,
    note: input.birthTime ? null : 'Birth time unknown: the Moon moves about 13° a day, so near a sign or nakshatra boundary the result may differ.',
  };
}

export function lagna(input: BirthInput) {
  const placements = placementsFor(input);
  const l = placements.find((p) => p.planet === 'Lagna')!;
  const lord = SIGN_LORDS[l.sign];
  const lordPlacement = placements.find((p) => p.planet === lord)!;
  return {
    ascendant: l.sign,
    ascendantHindi: SIGN_HINDI[l.sign],
    degree: l.degree,
    nakshatra: l.nakshatra,
    pada: l.pada,
    element: SIGN_ELEMENT[l.sign],
    lord,
    lordSign: lordPlacement.sign,
    lordHouse: lordPlacement.house,
    theme: SIGN_THEMES[l.sign as TropicalSign],
    planetsInFirst: placements.filter((p) => p.planet !== 'Lagna' && p.house === 1).map((p) => p.planet),
    note: timeNote(input),
  };
}

export function navamsa(input: BirthInput) {
  const placements = placementsFor(input);
  const d9Lagna = placements.find((p) => p.planet === 'Lagna')!.navamsaSign;
  const d9LagnaIndex = TROPICAL_SIGNS.indexOf(d9Lagna);
  const rows = placements.map((p) => {
    const idx = TROPICAL_SIGNS.indexOf(p.navamsaSign);
    return {
      planet: p.planet,
      rashiSign: p.sign,
      navamsaSign: p.navamsaSign,
      navamsaHouse: ((idx - d9LagnaIndex + 12) % 12) + 1,
      vargottama: p.sign === p.navamsaSign,
    };
  });
  return { navamsaLagna: d9Lagna, placements: rows, vargottama: rows.filter((r) => r.vargottama && r.planet !== 'Lagna').map((r) => r.planet), note: timeNote(input) };
}

// ---------------------------------------------------------------------------
// 5-7. Dasha & transit
// ---------------------------------------------------------------------------

export function dasha(input: BirthInput) {
  const date = instant(input);
  const moonSid = siderealLongitude(moonLongitude(date), date);
  // Walk the full 120-year Vimshottari cycle using the engine's own period math.
  const mahadashas: { lord: KundliPlanet; startDate: string; endDate: string }[] = [];
  let cursor = new Date(date.getTime() + 1000);
  for (let i = 0; i < 9; i++) {
    const p = computeCurrentMahadasha(moonSid, date, cursor);
    if (mahadashas.length && mahadashas[mahadashas.length - 1].lord === p.lord) break;
    mahadashas.push(p);
    cursor = new Date(new Date(p.endDate).getTime() + 1000);
  }
  // The first period is the balance remaining at birth, so it starts at birth.
  if (mahadashas[0]) mahadashas[0] = { ...mahadashas[0], startDate: date.toISOString() };
  const now = Date.now();
  const tree = mahadashas.map((m) => ({ ...m, antardashas: antardashas(m) }));
  const curMaha = tree.find((m) => new Date(m.startDate).getTime() <= now && now <= new Date(m.endDate).getTime());
  const curAntar = curMaha?.antardashas.find((a) => new Date(a.startDate).getTime() <= now && now <= new Date(a.endDate).getTime());
  const pratyantar = curMaha && curAntar ? pratyantardashas(curMaha.lord, curAntar) : [];
  const timeline = computeDashaTimeline(input.birthDate, input.birthTime, input.timezone, input.latitude, input.longitude);
  const { nakshatra } = nakshatraFromSidereal(moonSid);
  return {
    birthNakshatra: nakshatra,
    startingLord: mahadashas[0]?.lord ?? null,
    mahadashas: tree,
    pratyantardashas: pratyantar,
    current: timeline?.current ?? null,
    currentAntardasha: timeline?.currentAntardasha ?? null,
    upcomingAntardashas: timeline?.upcomingAntardashas ?? [],
    note: input.birthTime ? null : 'Birth time unknown: dasha dates can shift by several months because they depend on the Moon’s exact degree.',
  };
}

type SadeSatiPhase = 'rising' | 'peak' | 'setting';
const PHASE_LABEL: Record<SadeSatiPhase, string> = {
  rising: 'Rising phase (Saturn in the 12th from your Moon)',
  peak: 'Peak phase (Saturn over your Moon sign)',
  setting: 'Setting phase (Saturn in the 2nd from your Moon)',
};

function saturnSignIndex(d: Date): number {
  return Math.floor(siderealLongitude(eclipticLongitude(Astronomy.Body.Saturn, d), d) / 30);
}

/**
 * Shani Sade Sati: the ~7.5 years Saturn spends in the 12th, 1st and 2nd
 * signs from the natal Moon sign. Also reports Dhaiya (Saturn in the 4th or
 * 8th from the Moon, ~2.5 years each). Dates come from scanning Saturn's real
 * sidereal position every 2 days, so retrograde re-entries are captured.
 */
export function sadeSati(input: BirthInput, now = new Date()) {
  const date = instant(input);
  const moonIdx = Math.floor(siderealLongitude(moonLongitude(date), date) / 30);
  const from = new Date(Math.max(date.getTime(), now.getTime() - 32 * 365.25 * 864e5));
  const to = new Date(now.getTime() + 32 * 365.25 * 864e5);
  const STEP = 2 * 864e5;

  type Seg = { rel: number; start: Date; end: Date };
  const segs: Seg[] = [];
  for (let t = from.getTime(); t <= to.getTime(); t += STEP) {
    const rel = (saturnSignIndex(new Date(t)) - moonIdx + 12) % 12;
    const last = segs[segs.length - 1];
    if (last && last.rel === rel) last.end = new Date(t);
    else segs.push({ rel, start: new Date(t), end: new Date(t) });
  }

  const phaseOf = (rel: number): SadeSatiPhase | null => (rel === 11 ? 'rising' : rel === 0 ? 'peak' : rel === 1 ? 'setting' : null);
  // Group into cycles; a brief retrograde dip out of the window does not end a cycle.
  const cycles: { start: string; end: string; phases: { phase: SadeSatiPhase; label: string; start: string; end: string }[] }[] = [];
  let cur: (typeof cycles)[number] | null = null;
  for (const s of segs) {
    const ph = phaseOf(s.rel);
    if (ph) {
      if (!cur || new Date(s.start).getTime() - new Date(cur.end).getTime() > 400 * 864e5) {
        cur = { start: s.start.toISOString(), end: s.end.toISOString(), phases: [] };
        cycles.push(cur);
      }
      cur.end = s.end.toISOString();
      cur.phases.push({ phase: ph, label: PHASE_LABEL[ph], start: s.start.toISOString(), end: s.end.toISOString() });
    }
  }
  // A cycle clipped by the scan window edges is still reported, flagged.
  const dhaiya = segs
    .filter((s) => s.rel === 3 || s.rel === 7)
    .map((s) => ({ kind: s.rel === 3 ? 'Kantaka Shani (4th from Moon)' : 'Ashtama Shani (8th from Moon)', start: s.start.toISOString(), end: s.end.toISOString() }));

  const nowRel = (saturnSignIndex(now) - moonIdx + 12) % 12;
  const active = cycles.find((c) => new Date(c.start) <= now && now <= new Date(c.end)) ?? null;
  const next = cycles.find((c) => new Date(c.start) > now) ?? null;
  const previous = [...cycles].reverse().find((c) => new Date(c.end) < now) ?? null;
  const activeDhaiya = dhaiya.find((d) => new Date(d.start) <= now && now <= new Date(d.end)) ?? null;
  return {
    moonSign: TROPICAL_SIGNS[moonIdx],
    saturnNowIn: TROPICAL_SIGNS[saturnSignIndex(now)],
    inSadeSati: Boolean(phaseOf(nowRel)),
    currentPhase: phaseOf(nowRel) ? PHASE_LABEL[phaseOf(nowRel)!] : null,
    active,
    next,
    previous,
    activeDhaiya,
    nextDhaiya: dhaiya.find((d) => new Date(d.start) > now) ?? null,
    note: 'Dates are the days Saturn enters and leaves each sign by sidereal (Lahiri) position; different almanacs can differ by a few days.',
  };
}

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami',
  'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi',
];
const YOGA_NAMES = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula',
  'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyana',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
];
const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Garaja', 'Vanija', 'Vishti'];
const VARA = ['Ravivara (Sunday)', 'Somavara (Monday)', 'Mangalavara (Tuesday)', 'Budhavara (Wednesday)', 'Guruvara (Thursday)', 'Shukravara (Friday)', 'Shanivara (Saturday)'];

function karanaName(index0to59: number): string {
  if (index0to59 === 0) return 'Kimstughna';
  if (index0to59 >= 57) return ['Shakuni', 'Chatushpada', 'Naga'][index0to59 - 57];
  return MOVABLE_KARANAS[(index0to59 - 1) % 7];
}

/** Panchang at sunrise for a date and place: the five limbs plus the day's timing windows. */
export function panchang(dateYmd: string, latitude: number, longitude: number, timezone: string) {
  const noonLocal = birthInstantUtc(dateYmd, '12:00', timezone);
  const ss = sunriseSunset(noonLocal, latitude, longitude);
  const at = ss?.sunrise ?? noonLocal;
  const sun = siderealLongitude(sunLongitude(at), at);
  const moon = siderealLongitude(moonLongitude(at), at);
  const elong = (moon - sun + 360) % 360;
  const tithiIdx = Math.floor(elong / 12); // 0-29
  const paksha = tithiIdx < 15 ? 'Shukla Paksha (waxing)' : 'Krishna Paksha (waning)';
  const tithiName = tithiIdx === 14 ? 'Purnima' : tithiIdx === 29 ? 'Amavasya' : TITHI_NAMES[tithiIdx % 15];
  const yogaIdx = Math.floor(((sun + moon) % 360) / (360 / 27));
  const { nakshatra, pada } = nakshatraFromSidereal(moon);
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: timezone }).format(at);
  const varaIdx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
  const iso = (w: { start: Date; end: Date } | null) => (w ? { start: w.start.toISOString(), end: w.end.toISOString() } : null);
  return {
    date: dateYmd,
    sunrise: ss?.sunrise.toISOString() ?? null,
    sunset: ss?.sunset.toISOString() ?? null,
    vara: VARA[varaIdx],
    tithi: `${paksha.split(' ')[0]} ${tithiName}`,
    paksha,
    nakshatra: `${nakshatra} (pada ${pada})`,
    yoga: YOGA_NAMES[yogaIdx],
    karana: karanaName(Math.floor(elong / 6)),
    moonSign: TROPICAL_SIGNS[Math.floor(moon / 30)],
    sunSign: TROPICAL_SIGNS[Math.floor(sun / 30)],
    rahuKaal: iso(computeRahuKaal(noonLocal, latitude, longitude)),
    yamaganda: iso(computeYamagandaKaal(noonLocal, latitude, longitude)),
    gulika: iso(computeGulikaKaal(noonLocal, latitude, longitude)),
    abhijit: iso(computeAbhijitMuhurat(noonLocal, latitude, longitude)),
    choghadiya: (computeChoghadiyaWindows(noonLocal, latitude, longitude) ?? []).map((w) => ({
      name: w.name, quality: w.quality, start: w.start.toISOString(), end: w.end.toISOString(),
    })),
    note: 'Tithi, nakshatra, yoga and karana are given as they stand at local sunrise, the traditional reference point for the day.',
  };
}

// ---------------------------------------------------------------------------
// 8. Compatibility
// ---------------------------------------------------------------------------

export function kundliMilan(a: BirthInput, b: BirthInput) {
  const result = calculateMatch(asProfile(a, 'A'), asProfile(b, 'B'));
  return { ...result, names: { a: a.name ?? 'Person 1', b: b.name ?? 'Person 2' } };
}

// ---------------------------------------------------------------------------
// 9-10. Doshas
// ---------------------------------------------------------------------------

export function mangalDosha(input: BirthInput) {
  const facts = buildChartFacts(asProfile(input), 'A');
  const primary = checkMangalDoshaForProfile(facts);
  // Traditional cross-check from the Moon as well as the Lagna.
  const fromMoon = checkMangalDoshaForProfile({ ...facts, fullChartAvailable: false, houses: undefined });
  const marsSign = TROPICAL_SIGNS[Math.floor(facts.planetLongitudes.Mars / 30)];
  const marsIdx = Math.floor(facts.planetLongitudes.Mars / 30);
  const venusIdx = Math.floor(facts.planetLongitudes.Venus / 30);
  const houseFromVenus = ((marsIdx - venusIdx + 12) % 12) + 1;
  const venusInDoshaHouse = [1, 2, 4, 7, 8, 12].includes(houseFromVenus);
  const ownOrExalted = [0, 7, 9].includes(marsIdx);
  return {
    present: primary.present,
    basis: primary.basis,
    fromMoon: facts.fullChartAvailable ? { present: fromMoon.present, basis: fromMoon.basis } : null,
    fromVenus: {
      present: venusInDoshaHouse && !ownOrExalted,
      basis: `Mars in house ${houseFromVenus} from Venus${venusInDoshaHouse ? (ownOrExalted ? ' (cancelled: Mars in its own/exaltation sign)' : ' - a Mangal Dosha house') : ' - not a Mangal Dosha house'}`,
    },
    marsSign,
    marsHouse: facts.houses?.placements.Mars.house ?? null,
    houses: [1, 2, 4, 7, 8, 12],
    note: timeNote(input),
  };
}

const KAAL_SARP_TYPES = [
  'Anant', 'Kulik', 'Vasuki', 'Shankhpal', 'Padma', 'Mahapadma',
  'Takshak', 'Karkotak', 'Shankhachud', 'Ghatak', 'Vishdhar', 'Sheshnag',
];

/**
 * Kaal Sarp Dosha: all seven planets (Sun to Saturn) fall on one side of the
 * Rahu-Ketu axis. Named by the house Rahu occupies (Anant = 1st ... Sheshnag
 * = 12th). If exactly one planet sits outside the arc, traditions call it
 * partial (Anshik).
 */
export function kaalSarp(input: BirthInput) {
  const placements = placementsFor(input);
  const rahu = placements.find((p) => p.planet === 'Rahu')!;
  const seven = placements.filter((p) => !['Lagna', 'Rahu', 'Ketu'].includes(p.planet));
  // Arc measured forward from Rahu (0-180 = Rahu to Ketu, 180-360 = Ketu to Rahu).
  const offsets = seven.map((p) => ({ planet: p.planet, off: (p.longitude - rahu.longitude + 360) % 360 }));
  const sideA = offsets.filter((o) => o.off < 180);
  const sideB = offsets.filter((o) => o.off >= 180);
  const full = sideA.length === 7 || sideB.length === 7;
  const partial = !full && (sideA.length === 6 || sideB.length === 6);
  const outside = partial ? (sideA.length === 6 ? sideB : sideA).map((o) => o.planet) : [];
  // Traditional direction: planets hemmed from Rahu towards Ketu = Udit (ascending); the reverse = Anudit.
  const direction = full ? (sideA.length === 7 ? 'Planets lie from Rahu towards Ketu (Udit)' : 'Planets lie from Ketu towards Rahu (Anudit)') : null;
  return {
    present: full,
    partial,
    type: full || partial ? `${KAAL_SARP_TYPES[rahu.house - 1]} Kaal Sarp` : null,
    rahuHouse: rahu.house,
    rahuSign: rahu.sign,
    ketuSign: placements.find((p) => p.planet === 'Ketu')!.sign,
    outsidePlanets: outside,
    direction,
    note: timeNote(input),
  };
}

// ---------------------------------------------------------------------------
// 11. Remedies
// ---------------------------------------------------------------------------

export function gemstone(input: BirthInput) {
  const natal = computeNatalSummary(input.birthDate, input.birthTime, input.timezone);
  const primary = recommendPrimaryGemstone(natal);
  const alternative = recommendAlternativeGemstone(primary);
  return {
    moonSign: natal.moonSignSidereal,
    rulingPlanet: SIGN_LORDS[natal.moonSignSidereal as TropicalSign],
    primary,
    alternative,
    byGoal: input.birthTime ? gemstonesByGoal(asPlacements(placementsFor(input))) : null,
    byGoalNote: input.birthTime ? 'Goal-based stones follow the house lords counted from your Ascendant.' : 'Goal-based stones need an exact birth time, because they depend on your Ascendant.',
    caution:
      'Gemstones are a traditional practice, not a proven remedy. Many astrologers check the full chart before suggesting one, and a stone should never replace medical, financial or professional help.',
  };
}

// ---------------------------------------------------------------------------
// 12. Numerology
// ---------------------------------------------------------------------------

const NUMBER_PLANET = ['', 'Sun', 'Moon', 'Jupiter', 'Rahu', 'Mercury', 'Venus', 'Ketu', 'Saturn', 'Mars'];
const NUMBER_TRAIT = [
  '',
  'leadership, independence and initiative',
  'sensitivity, intuition and cooperation',
  'wisdom, optimism and teaching',
  'unconventional thinking and sudden change',
  'communication, versatility and quick thinking',
  'love, harmony, beauty and comfort',
  'introspection, spirituality and research',
  'discipline, patience and hard work',
  'energy, courage and drive',
];
const digitSum = (s: string) => s.replace(/\D/g, '').split('').reduce((a, c) => a + Number(c), 0);
const reduce = (n: number) => {
  while (n > 9) n = digitSum(String(n));
  return n;
};

/** Indian (Vedic) numerology: Moolaank from the day of birth, Bhagyank from the full date. */
export function numerology(birthDate: string, now = new Date(), name?: string | null) {
  const [y, m, d] = birthDate.split('-');
  const moolaank = reduce(Number(d));
  const bhagyank = reduce(digitSum(birthDate));
  const personalYear = reduce(digitSum(`${d}${m}${now.getFullYear()}`));
  const describe = (n: number) => ({ number: n, planet: NUMBER_PLANET[n], trait: NUMBER_TRAIT[n] });
  const nameNo = name && name.replace(/[^A-Za-z]/g, '').length ? chaldeanNameNumber(name) : null;
  return {
    name: nameNo ? { ...describe(nameNo.number), compound: nameNo.compound, harmonyWithMoolaank: numberHarmony(nameNo.number, moolaank), harmonyWithBhagyank: numberHarmony(nameNo.number, bhagyank) } : null,
    moolaank: describe(moolaank),
    bhagyank: describe(bhagyank),
    personalYear: { year: now.getFullYear(), ...describe(personalYear) },
    method: `Moolaank = digits of the birth day (${Number(d)}) reduced to one digit. Bhagyank = all digits of ${d}-${m}-${y} reduced to one digit. Personal year = birth day + month + ${now.getFullYear()}, reduced.`,
  };
}

// ---------------------------------------------------------------------------
// Nakshatra Finder and Ashtakavarga
// ---------------------------------------------------------------------------

export function nakshatra(input: BirthInput) {
  const date = instant(input);
  const moonSid = siderealLongitude(moonLongitude(date), date);
  const { nakshatra: n, pada } = nakshatraFromSidereal(moonSid);
  const sign = TROPICAL_SIGNS[Math.floor(moonSid / 30)];
  // Degrees travelled through the nakshatra (each spans 13 deg 20 min).
  const span = 360 / 27;
  const progress = Math.round(((moonSid % span) / span) * 100);
  return { ...nakshatraProfile(NAKSHATRAS.indexOf(n), pada, sign), moonSign: sign, progress, note: timeNote(input) };
}

export function ashtakavarga(input: BirthInput) {
  const av = ashtakavargaCalc(asPlacements(placementsFor(input)));
  return { ...av, note: timeNote(input) ?? 'Houses with 28 or more bindus are traditionally strong; below 25 is considered weak. A planet transiting a sign where it has 4 or more of its own bindus is traditionally supportive.' };
}
