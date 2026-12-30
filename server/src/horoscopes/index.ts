// Rashi (Moon-sign) horoscopes, computed from real transits.
//
// Method: classical Gochara. For each Moon sign, every planet's current
// sidereal sign is counted as a house from that Moon sign, and each planet is
// read as favourable or demanding according to the widely published Gochara
// table (e.g. Jupiter favourable in the 2nd, 5th, 7th, 9th, 11th from the
// Moon; Saturn in the 3rd, 6th, 11th). Area outlooks (love, career, money,
// health) weight the planets traditionally linked with each area. The text is
// assembled from those facts, so every line traces back to a real position.

import { computePlanetSiderealPositions, TROPICAL_SIGNS, birthInstantUtc, type TropicalSign } from '../astrology/engine';
import { getAstrologyKnowledgeEntry } from '../astrology/knowledgeBase/knowledgeBaseService';

type Body = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn' | 'Rahu' | 'Ketu';
const BODIES: Body[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

export const GOCHARA_GOOD: Record<Body, number[]> = {
  Sun: [3, 6, 10, 11],
  Moon: [1, 3, 6, 7, 10, 11],
  Mars: [3, 6, 11],
  Mercury: [2, 4, 6, 8, 10, 11],
  Jupiter: [2, 5, 7, 9, 11],
  Venus: [1, 2, 3, 4, 5, 8, 9, 11, 12],
  Saturn: [3, 6, 11],
  Rahu: [3, 6, 11],
  Ketu: [3, 6, 11],
};

const HOUSE_FROM_MOON = [
  'your sense of self and wellbeing', 'money, family and speech', 'courage, effort and short journeys', 'home, comfort and peace of mind',
  'creativity, romance, children and study', 'work routines, health and competition', 'partnerships and marriage', 'sudden changes, research and shared money',
  'fortune, mentors, faith and long journeys', 'career, status and public life', 'income, gains and friendships', 'expenses, rest, travel abroad and letting go',
];

const PLANET_DOMAIN: Record<Body, string> = {
  Sun: 'confidence, authority and recognition',
  Moon: 'mood, comfort and day-to-day feelings',
  Mars: 'energy, drive and decisive action',
  Mercury: 'communication, trade and quick thinking',
  Jupiter: 'growth, wisdom and good fortune',
  Venus: 'love, pleasure, beauty and comfort',
  Saturn: 'discipline, responsibility and long-term results',
  Rahu: 'ambition, the unusual and sudden opportunity',
  Ketu: 'detachment, insight and inner work',
};

const AREA_WEIGHTS: Record<'love' | 'career' | 'money' | 'health', Partial<Record<Body, number>>> = {
  love: { Venus: 3, Moon: 1, Jupiter: 1, Mars: 1 },
  career: { Sun: 2, Saturn: 2, Mars: 1, Jupiter: 1, Mercury: 1 },
  money: { Jupiter: 3, Venus: 1, Mercury: 1, Saturn: 1 },
  health: { Sun: 1, Mars: 2, Saturn: 2, Moon: 1, Rahu: 1 },
};

const PLANET_COLOR: Record<Body, string> = {
  Sun: 'Orange', Moon: 'White', Mars: 'Red', Mercury: 'Green', Jupiter: 'Yellow', Venus: 'Pink', Saturn: 'Navy blue', Rahu: 'Grey', Ketu: 'Brown',
};
const PLANET_NUMBER: Record<Body, number> = { Sun: 1, Moon: 2, Jupiter: 3, Rahu: 4, Mercury: 5, Venus: 6, Ketu: 7, Saturn: 8, Mars: 9 };

export type Period = 'daily' | 'monthly' | 'yearly';
type Transit = { body: Body; sign: TropicalSign; house: number; good: boolean };

function transitsFor(moonSignIdx: number, date: Date): Transit[] {
  return computePlanetSiderealPositions(date).map((p) => {
    const house = ((p.signIndex - moonSignIdx + 12) % 12) + 1;
    return { body: p.planet as Body, sign: p.sign, house, good: GOCHARA_GOOD[p.planet as Body].includes(house) };
  });
}

function areaScores(ts: Transit[], moonWeight: number) {
  const out = {} as Record<keyof typeof AREA_WEIGHTS, number>;
  for (const area of Object.keys(AREA_WEIGHTS) as (keyof typeof AREA_WEIGHTS)[]) {
    const w = { ...AREA_WEIGHTS[area], Moon: (AREA_WEIGHTS[area].Moon ?? 0) + moonWeight };
    let tot = 0;
    let good = 0;
    for (const t of ts) {
      const wt = w[t.body] ?? 0;
      tot += wt;
      if (t.good) good += wt;
    }
    out[area] = Math.max(1, Math.min(5, Math.round(1 + (good / Math.max(tot, 1)) * 4)));
  }
  return out;
}

const AREA_LINES: Record<string, Record<'high' | 'mid' | 'low', string>> = {
  love: {
    high: 'Relationships feel easier; a good time to express affection or plan time together.',
    mid: 'Steady in love. Small, consistent gestures matter more than grand ones.',
    low: 'Give partners and family extra patience; avoid reading too much into one conversation.',
  },
  career: {
    high: 'Effort is noticed. Push forward on visible work and ask for what you need.',
    mid: 'Work moves at its normal pace. Finish what is open before starting more.',
    low: 'Keep a low profile at work, double-check details and avoid unnecessary conflict.',
  },
  money: {
    high: 'Supportive for gains and sensible financial decisions.',
    mid: 'Finances are steady. Stick to the plan rather than chasing quick wins.',
    low: 'Avoid impulsive spending and big commitments; review before you sign.',
  },
  health: {
    high: 'Good energy. Use it for exercise and routines you have been postponing.',
    mid: 'Energy is average; sleep and regular meals will make the difference.',
    low: 'Rest more than usual and do not ignore small aches or fatigue.',
  },
};
const band = (n: number) => (n >= 4 ? 'high' : n >= 3 ? 'mid' : 'low');

function transitLine(t: Transit): string {
  const where = `${t.body} in your ${ordinal(t.house)} house (${HOUSE_FROM_MOON[t.house - 1]})`;
  return t.good
    ? `${where} supports ${PLANET_DOMAIN[t.body]}.`
    : `${where} asks for care around ${PLANET_DOMAIN[t.body]}.`;
}
const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

const RASHI_ID: Record<TropicalSign, string> = {
  Aries: 'mesha', Taurus: 'vrishabha', Gemini: 'mithuna', Cancer: 'karka', Leo: 'simha', Virgo: 'kanya',
  Libra: 'tula', Scorpio: 'vrishchika', Sagittarius: 'dhanu', Capricorn: 'makara', Aquarius: 'kumbha', Pisces: 'meena',
};

function signInfo(sign: TropicalSign) {
  const kb = getAstrologyKnowledgeEntry(`vedic-rashi-${RASHI_ID[sign]}`);
  return { sign, rashi: RASHI_ID[sign].charAt(0).toUpperCase() + RASHI_ID[sign].slice(1), element: kb?.element ?? null, rulingPlanet: kb?.rulingPlanet ?? null, summary: kb?.summary ?? null, libraryId: kb?.featureId ?? null };
}

function lucky(ts: Transit[]) {
  const order: Body[] = ['Jupiter', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mars', 'Saturn', 'Rahu', 'Ketu'];
  const best = order.find((b) => ts.find((t) => t.body === b)?.good) ?? 'Moon';
  return { planet: best, color: PLANET_COLOR[best], number: PLANET_NUMBER[best] };
}

/** Days on which a body changes sign between two dates (scanned daily, refined to the hour). */
function ingresses(from: Date, to: Date, bodies: Body[]) {
  const out: { body: Body; date: string; sign: TropicalSign }[] = [];
  const signAt = (d: Date) => Object.fromEntries(computePlanetSiderealPositions(d).map((p) => [p.planet, p.signIndex])) as Record<Body, number>;
  let prev = signAt(from);
  for (let t = from.getTime() + 864e5; t <= to.getTime(); t += 864e5) {
    const cur = signAt(new Date(t));
    for (const b of bodies) {
      if (cur[b] !== prev[b]) {
        // binary search within the day for the hour of ingress
        let lo = t - 864e5;
        let hi = t;
        for (let i = 0; i < 12; i++) {
          const mid = (lo + hi) / 2;
          if (signAt(new Date(mid))[b] === prev[b]) lo = mid;
          else hi = mid;
        }
        out.push({ body: b, date: new Date(hi).toISOString(), sign: TROPICAL_SIGNS[cur[b]] });
      }
    }
    prev = cur;
  }
  return out;
}

const cache = new Map<string, unknown>();
function cached<T>(key: string, fn: () => T): T {
  if (cache.has(key)) return cache.get(key) as T;
  const v = fn();
  cache.set(key, v);
  if (cache.size > 2000) cache.delete(cache.keys().next().value as string);
  return v;
}

export function horoscope(sign: TropicalSign, period: Period, dateYmd: string, timezone = 'Asia/Kolkata') {
  return cached(`${sign}|${period}|${dateYmd}|${timezone}`, () => build(sign, period, dateYmd, timezone));
}

function build(sign: TropicalSign, period: Period, dateYmd: string, timezone: string) {
  const idx = TROPICAL_SIGNS.indexOf(sign);
  const [y, m] = dateYmd.split('-').map(Number);

  if (period === 'daily') {
    const at = birthInstantUtc(dateYmd, '12:00', timezone);
    const ts = transitsFor(idx, at);
    const moon = ts.find((t) => t.body === 'Moon')!;
    const areas = areaScores(ts, 3);
    const highlights = ts.filter((t) => ['Sun', 'Mars', 'Venus', 'Mercury'].includes(t.body));
    return {
      sign: signInfo(sign),
      period,
      label: new Date(at).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: timezone }),
      headline: moon.good
        ? `The Moon moves through your ${ordinal(moon.house)} house, a supportive day for ${HOUSE_FROM_MOON[moon.house - 1]}.`
        : `The Moon moves through your ${ordinal(moon.house)} house; go gently with ${HOUSE_FROM_MOON[moon.house - 1]}.`,
      overview: [transitLine(moon), ...highlights.map(transitLine)],
      areas: Object.fromEntries(Object.entries(areas).map(([k, v]) => [k, { score: v, text: AREA_LINES[k][band(v)] }])),
      lucky: lucky(ts),
      transits: ts,
    };
  }

  if (period === 'monthly') {
    const start = birthInstantUtc(`${y}-${String(m).padStart(2, '0')}-01`, '00:00', timezone);
    const end = new Date(birthInstantUtc(`${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, '0')}-01`, '00:00', timezone).getTime() - 1);
    const mid = new Date((start.getTime() + end.getTime()) / 2);
    const ts = transitsFor(idx, mid).filter((t) => t.body !== 'Moon');
    const areas = areaScores(ts, 0);
    const changes = ingresses(start, end, ['Sun', 'Mars', 'Mercury', 'Venus', 'Jupiter', 'Saturn', 'Rahu', 'Ketu']).map((c) => {
      const house = ((TROPICAL_SIGNS.indexOf(c.sign) - idx + 12) % 12) + 1;
      const good = GOCHARA_GOOD[c.body].includes(house);
      return { ...c, house, good, text: `${c.body} enters ${c.sign}, your ${ordinal(house)} house (${HOUSE_FROM_MOON[house - 1]}).${good ? ' Traditionally a helpful shift.' : ' Traditionally a shift that asks for care.'}` };
    });
    const slow = ts.filter((t) => ['Jupiter', 'Saturn', 'Rahu', 'Ketu'].includes(t.body));
    const fast = ts.filter((t) => ['Sun', 'Mars', 'Mercury', 'Venus'].includes(t.body));
    return {
      sign: signInfo(sign),
      period,
      label: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: timezone }),
      headline: `${fast.filter((t) => t.good).length >= 2 ? 'A month with momentum' : 'A month for steady effort'}: ${fast.filter((t) => t.good).map((t) => t.body).join(', ') || 'few fast planets'} ${fast.filter((t) => t.good).length === 1 ? 'is' : 'are'} well placed for you.`,
      overview: [...fast.map(transitLine), ...slow.map(transitLine)],
      keyDates: changes,
      areas: Object.fromEntries(Object.entries(areas).map(([k, v]) => [k, { score: v, text: AREA_LINES[k][band(v)] }])),
      lucky: lucky(ts),
      transits: ts,
    };
  }

  // yearly
  const start = birthInstantUtc(`${y}-01-01`, '00:00', timezone);
  const end = birthInstantUtc(`${y}-12-31`, '23:59', timezone);
  const mid = birthInstantUtc(`${y}-07-01`, '12:00', timezone);
  const ts = transitsFor(idx, mid).filter((t) => t.body !== 'Moon');
  const big = ingresses(start, end, ['Jupiter', 'Saturn', 'Rahu', 'Ketu']).map((c) => {
    const house = ((TROPICAL_SIGNS.indexOf(c.sign) - idx + 12) % 12) + 1;
    return { ...c, house, good: GOCHARA_GOOD[c.body].includes(house), text: `${c.body} moves into ${c.sign}, your ${ordinal(house)} house (${HOUSE_FROM_MOON[house - 1]}).` };
  });
  const saturnAt = (d: Date) => transitsFor(idx, d).find((t) => t.body === 'Saturn')!.house;
  const sadeSatiStatus = (h: number) => (h === 12 ? 'rising phase of Sade Sati' : h === 1 ? 'peak of Sade Sati' : h === 2 ? 'setting phase of Sade Sati' : h === 4 ? 'Kantaka Shani (Dhaiya)' : h === 8 ? 'Ashtama Shani (Dhaiya)' : null);
  const quarters = [1, 4, 7, 10].map((mo) => {
    const d = birthInstantUtc(`${y}-${String(mo).padStart(2, '0')}-15`, '12:00', timezone);
    const qt = transitsFor(idx, d).filter((t) => t.body !== 'Moon');
    const sc = areaScores(qt, 0);
    return { quarter: `Q${(mo + 2) / 3}`, months: ['Jan to Mar', 'Apr to Jun', 'Jul to Sep', 'Oct to Dec'][(mo - 1) / 3], areas: sc };
  });
  const jup = ts.find((t) => t.body === 'Jupiter')!;
  const sat = ts.find((t) => t.body === 'Saturn')!;
  const ssStart = sadeSatiStatus(saturnAt(start));
  const ssEnd = sadeSatiStatus(saturnAt(end));
  return {
    sign: signInfo(sign),
    period,
    label: String(y),
    headline: `${jup.good ? 'Jupiter supports growth' : 'Jupiter asks for patience'} and ${sat.good ? 'Saturn rewards effort' : 'Saturn tests commitments'} for ${sign} Moon in ${y}.`,
    overview: [transitLine(jup), transitLine(sat), ...ts.filter((t) => t.body === 'Rahu' || t.body === 'Ketu').map(transitLine)],
    keyDates: big,
    saturn: { start: ssStart, end: ssEnd },
    quarters,
    areas: Object.fromEntries(Object.entries(areaScores(ts, 0)).map(([k, v]) => [k, { score: v, text: AREA_LINES[k][band(v)] }])),
    lucky: lucky(ts),
    transits: ts,
  };
}

/** Short teaser for every sign, for the horoscope index page. */
export function overviewAllSigns(period: Period, dateYmd: string, timezone = 'Asia/Kolkata') {
  return TROPICAL_SIGNS.map((s) => {
    const h = horoscope(s, period, dateYmd, timezone) as any;
    const areas = h.areas as Record<string, { score: number }>;
    const avg = Object.values(areas).reduce((a, b) => a + b.score, 0) / 4;
    return { ...h.sign, headline: h.headline, score: Math.round(avg * 10) / 10 };
  });
}

export { BODIES };
