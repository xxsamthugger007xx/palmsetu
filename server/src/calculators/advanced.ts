// Deeper Vedic instruments built on the shared engine: planetary dignity,
// classical yogas, Ashtakavarga (Parashari bindu tables), nakshatra profile,
// the full Vimshottari tree, goal-based gemstones and Chaldean name numbers.
// Every rule here is a standard, widely published classical rule; each result
// carries the rule it used so the reasoning is visible to the reader.

import { NAKSHATRAS, TROPICAL_SIGNS, DASHA_ORDER, DASHA_YEARS, type KundliPlanet, type TropicalSign } from '../astrology/engine';
import { YONI_BY_NAKSHATRA_INDEX, GANA_BY_NAKSHATRA_INDEX, NADI_BY_NAKSHATRA_INDEX, VARNA_BY_SIGN, FRIENDS } from '../matching/gunaMilan';
import { ENEMIES } from '../matching/gunaMilan';
import { buildGemstoneDefinition } from '../gemstone/recommendationEngine';
import { getAstrologyKnowledgeEntry } from '../astrology/knowledgeBase/knowledgeBaseService';

export type Graha7 = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn';
export const GRAHA7: Graha7[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

export const SIGN_LORD_IDX: KundliPlanet[] = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];

export type Placement = { planet: KundliPlanet; signIndex: number; house: number; longitude: number };

// ---------------------------------------------------------------------------
// Dignity (BPHS): exaltation, own sign, moolatrikona, debilitation, friendship
// ---------------------------------------------------------------------------
const EXALT: Record<Graha7, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const OWN: Record<Graha7, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };
const MOOLATRIKONA: Record<Graha7, number> = { Sun: 4, Moon: 1, Mars: 0, Mercury: 5, Jupiter: 8, Venus: 6, Saturn: 10 };

export type Dignity = 'exalted' | 'moolatrikona' | 'own' | 'friend' | 'neutral' | 'enemy' | 'debilitated';
export const DIGNITY_SCORE: Record<Dignity, number> = { exalted: 100, moolatrikona: 90, own: 80, friend: 60, neutral: 45, enemy: 25, debilitated: 5 };

export function dignity(planet: KundliPlanet, signIndex: number): Dignity | null {
  if (!GRAHA7.includes(planet as Graha7)) return null;
  const p = planet as Graha7;
  if (EXALT[p] === signIndex) return 'exalted';
  if ((EXALT[p] + 6) % 12 === signIndex) return 'debilitated';
  if (MOOLATRIKONA[p] === signIndex) return 'moolatrikona';
  if (OWN[p].includes(signIndex)) return 'own';
  const lord = SIGN_LORD_IDX[signIndex] as Graha7;
  if (FRIENDS[p].includes(lord)) return 'friend';
  if (ENEMIES[p].includes(lord)) return 'enemy';
  return 'neutral';
}

const houseOf = (ps: Placement[], planet: KundliPlanet) => ps.find((p) => p.planet === planet)!.house;
const signOf = (ps: Placement[], planet: KundliPlanet) => ps.find((p) => p.planet === planet)!.signIndex;
const distance = (fromSign: number, toSign: number) => ((toSign - fromSign + 12) % 12) + 1;
export const lordOfHouse = (ps: Placement[], house: number): KundliPlanet => SIGN_LORD_IDX[(signOf(ps, 'Lagna') + house - 1) % 12];
const KENDRA = [1, 4, 7, 10];
const TRIKONA = [1, 5, 9];
const DUSTHANA = [6, 8, 12];

// ---------------------------------------------------------------------------
// Yogas
// ---------------------------------------------------------------------------
export type Yoga = { name: string; kind: 'auspicious' | 'challenging' | 'mixed'; formedBy: string; meaning: string };

export function detectYogas(ps: Placement[], fullChart: boolean): Yoga[] {
  const out: Yoga[] = [];
  const moonSign = signOf(ps, 'Moon');
  const sunSign = signOf(ps, 'Sun');
  const fromMoon = (pl: KundliPlanet) => distance(moonSign, signOf(ps, pl));
  const fromSun = (pl: KundliPlanet) => distance(sunSign, signOf(ps, pl));

  // Gajakesari: Jupiter in a kendra from the Moon.
  if ([1, 4, 7, 10].includes(fromMoon('Jupiter')))
    out.push({ name: 'Gajakesari Yoga', kind: 'auspicious', formedBy: `Jupiter in the ${ordinal(fromMoon('Jupiter'))} from the Moon`, meaning: 'Traditionally linked with wisdom, reputation and the support of others.' });

  if (signOf(ps, 'Sun') === signOf(ps, 'Mercury'))
    out.push({ name: 'Budhaditya Yoga', kind: 'auspicious', formedBy: `Sun and Mercury together in ${TROPICAL_SIGNS[sunSign]}`, meaning: 'Traditionally linked with intelligence, learning and clear communication.' });

  if (signOf(ps, 'Moon') === signOf(ps, 'Mars'))
    out.push({ name: 'Chandra-Mangal Yoga', kind: 'auspicious', formedBy: `Moon and Mars together in ${TROPICAL_SIGNS[moonSign]}`, meaning: 'Traditionally linked with drive and earning through effort and enterprise.' });

  // Lunar yogas (planets other than Sun, Rahu, Ketu around the Moon).
  const MOON_ASPECTS: KundliPlanet[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const second = MOON_ASPECTS.filter((p) => fromMoon(p) === 2);
  const twelfth = MOON_ASPECTS.filter((p) => fromMoon(p) === 12);
  const withMoon = MOON_ASPECTS.filter((p) => fromMoon(p) === 1);
  if (second.length && twelfth.length) out.push({ name: 'Durudhara Yoga', kind: 'auspicious', formedBy: `${second.join(', ')} in the 2nd and ${twelfth.join(', ')} in the 12th from the Moon`, meaning: 'Traditionally linked with comfort, resources and generosity.' });
  else if (second.length) out.push({ name: 'Sunapha Yoga', kind: 'auspicious', formedBy: `${second.join(', ')} in the 2nd from the Moon`, meaning: 'Traditionally linked with self-made wealth and a good name.' });
  else if (twelfth.length) out.push({ name: 'Anapha Yoga', kind: 'auspicious', formedBy: `${twelfth.join(', ')} in the 12th from the Moon`, meaning: 'Traditionally linked with good health, poise and contentment.' });
  else if (!withMoon.length) out.push({ name: 'Kemadruma Yoga', kind: 'challenging', formedBy: 'No planet (other than the Sun and nodes) in the 2nd, 12th or with the Moon', meaning: 'Traditionally read as periods of feeling unsupported. Many classical cancellations exist, so it is rarely read on its own.' });

  // Solar yogas (planets other than Moon, Rahu, Ketu around the Sun).
  const SUN_ASPECTS: KundliPlanet[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const s2 = SUN_ASPECTS.filter((p) => fromSun(p) === 2);
  const s12 = SUN_ASPECTS.filter((p) => fromSun(p) === 12);
  if (s2.length && s12.length) out.push({ name: 'Ubhayachari Yoga', kind: 'auspicious', formedBy: `${s2.join(', ')} in the 2nd and ${s12.join(', ')} in the 12th from the Sun`, meaning: 'Traditionally linked with eloquence, balance and recognition.' });
  else if (s2.length) out.push({ name: 'Vesi Yoga', kind: 'auspicious', formedBy: `${s2.join(', ')} in the 2nd from the Sun`, meaning: 'Traditionally linked with truthfulness and steady effort.' });
  else if (s12.length) out.push({ name: 'Vosi Yoga', kind: 'auspicious', formedBy: `${s12.join(', ')} in the 12th from the Sun`, meaning: 'Traditionally linked with skill, learning and charity.' });

  // Adhi Yoga: benefics in the 6th, 7th and 8th from the Moon.
  const adhi = (['Mercury', 'Jupiter', 'Venus'] as KundliPlanet[]).filter((p) => [6, 7, 8].includes(fromMoon(p)));
  if (adhi.length >= 2) out.push({ name: 'Adhi Yoga', kind: 'auspicious', formedBy: `${adhi.join(', ')} in the 6th-8th from the Moon`, meaning: 'Traditionally linked with leadership and a comfortable position in life.' });

  if (fullChart) {
    // Pancha Mahapurusha: Mars/Mercury/Jupiter/Venus/Saturn in own or exalted sign in a kendra.
    const MAHA: [KundliPlanet, string, string][] = [
      ['Mars', 'Ruchaka', 'courage, leadership and physical vitality'],
      ['Mercury', 'Bhadra', 'intellect, eloquence and business sense'],
      ['Jupiter', 'Hamsa', 'wisdom, ethics and respect'],
      ['Venus', 'Malavya', 'refinement, art, comfort and relationships'],
      ['Saturn', 'Sasa', 'discipline, endurance and authority over people'],
    ];
    for (const [pl, name, gist] of MAHA) {
      const d = dignity(pl, signOf(ps, pl));
      if ((d === 'own' || d === 'exalted' || d === 'moolatrikona') && KENDRA.includes(houseOf(ps, pl)))
        out.push({ name: `${name} Yoga (Pancha Mahapurusha)`, kind: 'auspicious', formedBy: `${pl} ${d} in ${TROPICAL_SIGNS[signOf(ps, pl)]}, house ${houseOf(ps, pl)}`, meaning: `Traditionally linked with ${gist}.` });
    }
    // Raja Yoga: a kendra lord and a trikona lord together (different planets).
    const kendraLords = new Set([4, 7, 10].map((h) => lordOfHouse(ps, h)));
    const trikonaLords = new Set([5, 9].map((h) => lordOfHouse(ps, h)));
    const seen = new Set<string>();
    for (const k of kendraLords)
      for (const t of trikonaLords) {
        if (k === t) continue;
        if (signOf(ps, k) === signOf(ps, t)) {
          const key = [k, t].sort().join('+');
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({ name: 'Raja Yoga', kind: 'auspicious', formedBy: `${k} (kendra lord) with ${t} (trikona lord) in house ${houseOf(ps, k)}`, meaning: 'Traditionally linked with rise in status, authority and success.' });
        }
      }
    // A single planet ruling both a kendra and a trikona is a Yogakaraka.
    for (const pl of GRAHA7) {
      const rules = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((h) => lordOfHouse(ps, h) === pl);
      if (rules.some((h) => [4, 7, 10].includes(h)) && rules.some((h) => [5, 9].includes(h)))
        out.push({ name: 'Yogakaraka', kind: 'auspicious', formedBy: `${pl} rules houses ${rules.join(' and ')}`, meaning: `${pl} rules both a kendra and a trikona, so it is traditionally the most helpful planet for this Ascendant.` });
    }
    // Dhana Yoga: lords of 2 and 11 together, or with lords of 5 and 9.
    const wealthLords = new Set([2, 11].map((h) => lordOfHouse(ps, h)));
    const luckLords = new Set([5, 9].map((h) => lordOfHouse(ps, h)));
    const dhana = new Set<string>();
    for (const w of wealthLords)
      for (const l of [...wealthLords, ...luckLords]) {
        if (w === l || signOf(ps, w) !== signOf(ps, l)) continue;
        const key = [w, l].sort().join('+');
        if (dhana.has(key)) continue;
        dhana.add(key);
        out.push({ name: 'Dhana Yoga', kind: 'auspicious', formedBy: `${w} and ${l} together in house ${houseOf(ps, w)}`, meaning: 'A classical wealth combination between the lords of the houses of income, savings and fortune.' });
      }
    // Viparita Raja Yoga: lord of 6, 8 or 12 placed in 6, 8 or 12.
    for (const h of DUSTHANA) {
      const lord = lordOfHouse(ps, h);
      if (DUSTHANA.includes(houseOf(ps, lord)))
        out.push({ name: 'Viparita Raja Yoga', kind: 'mixed', formedBy: `${h}th lord ${lord} in house ${houseOf(ps, lord)}`, meaning: 'Traditionally read as success that comes after, or through, difficulty.' });
    }
  }
  return dedupe(out);
}

function dedupe(ys: Yoga[]) {
  const s = new Set<string>();
  return ys.filter((y) => (s.has(y.name + y.formedBy) ? false : (s.add(y.name + y.formedBy), true)));
}
export const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

// ---------------------------------------------------------------------------
// Ashtakavarga (BPHS benefic places, counted from each contributor)
// ---------------------------------------------------------------------------
type Contributor = Graha7 | 'Lagna';
const CONTRIBUTORS: Contributor[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Lagna'];
export const AV_TABLE: Record<Graha7, Record<Contributor, number[]>> = {
  Sun: { Sun: [1, 2, 4, 7, 8, 9, 10, 11], Moon: [3, 6, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [3, 5, 6, 9, 10, 11, 12], Jupiter: [5, 6, 9, 11], Venus: [6, 7, 12], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [3, 4, 6, 10, 11, 12] },
  Moon: { Sun: [3, 6, 7, 8, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [2, 3, 5, 6, 9, 10, 11], Mercury: [1, 3, 4, 5, 7, 8, 10, 11], Jupiter: [1, 4, 7, 8, 10, 11, 12], Venus: [3, 4, 5, 7, 9, 10, 11], Saturn: [3, 5, 6, 11], Lagna: [3, 6, 10, 11] },
  Mars: { Sun: [3, 5, 6, 10, 11], Moon: [3, 6, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [3, 5, 6, 11], Jupiter: [6, 10, 11, 12], Venus: [6, 8, 11, 12], Saturn: [1, 4, 7, 8, 9, 10, 11], Lagna: [1, 3, 6, 10, 11] },
  Mercury: { Sun: [5, 6, 9, 11, 12], Moon: [2, 4, 6, 8, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [1, 3, 5, 6, 9, 10, 11, 12], Jupiter: [6, 8, 11, 12], Venus: [1, 2, 3, 4, 5, 8, 9, 11], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [1, 2, 4, 6, 8, 10, 11] },
  Jupiter: { Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11], Moon: [2, 5, 7, 9, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [1, 2, 4, 5, 6, 9, 10, 11], Jupiter: [1, 2, 3, 4, 7, 8, 10, 11], Venus: [2, 5, 6, 9, 10, 11], Saturn: [3, 5, 6, 12], Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11] },
  Venus: { Sun: [8, 11, 12], Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12], Mars: [3, 5, 6, 9, 11, 12], Mercury: [3, 5, 6, 9, 11], Jupiter: [5, 8, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11], Saturn: [3, 4, 5, 8, 9, 10, 11], Lagna: [1, 2, 3, 4, 5, 8, 9, 11] },
  Saturn: { Sun: [1, 2, 4, 7, 8, 10, 11], Moon: [3, 6, 11], Mars: [3, 5, 6, 10, 11, 12], Mercury: [6, 8, 9, 10, 11, 12], Jupiter: [5, 6, 11, 12], Venus: [6, 11, 12], Saturn: [3, 5, 6, 11], Lagna: [1, 3, 4, 6, 10, 11] },
};

export function ashtakavarga(ps: Placement[]) {
  const lagnaSign = signOf(ps, 'Lagna');
  const contributorSign = (c: Contributor) => (c === 'Lagna' ? lagnaSign : signOf(ps, c));
  // bindus[planet][signIndex]
  const bav = {} as Record<Graha7, number[]>;
  for (const pl of GRAHA7) {
    const row = Array(12).fill(0);
    for (const c of CONTRIBUTORS) for (const h of AV_TABLE[pl][c]) row[(contributorSign(c) + h - 1) % 12] += 1;
    bav[pl] = row;
  }
  const sav = Array.from({ length: 12 }, (_, s) => GRAHA7.reduce((a, pl) => a + bav[pl][s], 0));
  const byHouse = Array.from({ length: 12 }, (_, i) => {
    const s = (lagnaSign + i) % 12;
    return { house: i + 1, sign: TROPICAL_SIGNS[s], total: sav[s], planets: Object.fromEntries(GRAHA7.map((pl) => [pl, bav[pl][s]])) as Record<Graha7, number> };
  });
  return {
    houses: byHouse,
    planetTotals: Object.fromEntries(GRAHA7.map((pl) => [pl, bav[pl].reduce((a, b) => a + b, 0)])) as Record<Graha7, number>,
    total: sav.reduce((a, b) => a + b, 0),
    strongest: [...byHouse].sort((a, b) => b.total - a.total).slice(0, 3).map((h) => h.house),
    weakest: [...byHouse].sort((a, b) => a.total - b.total).slice(0, 3).map((h) => h.house),
    // Planet's own bindus in the sign it occupies (transit-strength reading).
    planetInOwnSign: Object.fromEntries(GRAHA7.map((pl) => [pl, bav[pl][signOf(ps, pl)]])) as Record<Graha7, number>,
  };
}

// ---------------------------------------------------------------------------
// Nakshatra profile
// ---------------------------------------------------------------------------
const NAKSHATRA_SYMBOL = [
  "Horse's head", 'Yoni (womb)', 'Razor or flame', 'Chariot or ox-cart', "Deer's head", 'Teardrop', 'Bow and quiver', "Cow's udder or lotus", 'Coiled serpent',
  'Royal throne', 'Front legs of a bed', 'Back legs of a bed', 'Hand', 'Pearl or bright jewel', 'Young sprout swaying in the wind', 'Triumphal arch', 'Lotus', 'Earring or umbrella',
  'Bunch of roots', "Elephant's tusk or fan", 'Small cot or tusk', 'Ear or three footprints', 'Drum', 'Empty circle', 'Swords or front of a funeral cot', 'Back of a funeral cot or twins', 'Fish or drum',
];
const NAKSHATRA_DEITY = [
  'Ashwini Kumaras', 'Yama', 'Agni', 'Brahma', 'Soma', 'Rudra', 'Aditi', 'Brihaspati', 'Nagas',
  'Pitris', 'Bhaga', 'Aryaman', 'Savitar', 'Vishwakarma', 'Vayu', 'Indra and Agni', 'Mitra', 'Indra',
  'Nirriti', 'Apas', 'Vishwadevas', 'Vishnu', 'Vasus', 'Varuna', 'Aja Ekapada', 'Ahir Budhnya', 'Pushan',
];
// Starting syllables (Avakhada), four per nakshatra in pada order.
const NAKSHATRA_SYLLABLES = [
  ['Chu', 'Che', 'Cho', 'La'], ['Li', 'Lu', 'Le', 'Lo'], ['A', 'I', 'U', 'E'], ['O', 'Va', 'Vi', 'Vu'], ['Ve', 'Vo', 'Ka', 'Ki'], ['Ku', 'Gha', 'Ng', 'Chha'],
  ['Ke', 'Ko', 'Ha', 'Hi'], ['Hu', 'He', 'Ho', 'Da'], ['Di', 'Du', 'De', 'Do'], ['Ma', 'Mi', 'Mu', 'Me'], ['Mo', 'Ta', 'Ti', 'Tu'], ['Te', 'To', 'Pa', 'Pi'],
  ['Pu', 'Sha', 'Na', 'Tha'], ['Pe', 'Po', 'Ra', 'Ri'], ['Ru', 'Re', 'Ro', 'Ta'], ['Ti', 'Tu', 'Te', 'To'], ['Na', 'Ni', 'Nu', 'Ne'], ['No', 'Ya', 'Yi', 'Yu'],
  ['Ye', 'Yo', 'Bha', 'Bhi'], ['Bhu', 'Dha', 'Pha', 'Dha'], ['Bhe', 'Bho', 'Ja', 'Ji'], ['Ju', 'Je', 'Jo', 'Gha'], ['Ga', 'Gi', 'Gu', 'Ge'], ['Go', 'Sa', 'Si', 'Su'],
  ['Se', 'So', 'Da', 'Di'], ['Du', 'Tha', 'Jha', 'Na'], ['De', 'Do', 'Cha', 'Chi'],
];

export function nakshatraProfile(nakshatraIndex: number, pada: number, moonSign: TropicalSign) {
  const name = NAKSHATRAS[nakshatraIndex];
  const kb = getAstrologyKnowledgeEntry(`vedic-nakshatra-${name.toLowerCase().replace(/\s+/g, '-')}`);
  const navamsaSign = TROPICAL_SIGNS[(nakshatraIndex * 4 + (pada - 1)) % 12];
  return {
    nakshatra: name,
    number: nakshatraIndex + 1,
    pada,
    lord: DASHA_ORDER[nakshatraIndex % 9],
    deity: NAKSHATRA_DEITY[nakshatraIndex],
    symbol: NAKSHATRA_SYMBOL[nakshatraIndex],
    gana: GANA_BY_NAKSHATRA_INDEX[nakshatraIndex],
    yoni: YONI_BY_NAKSHATRA_INDEX[nakshatraIndex],
    nadi: NADI_BY_NAKSHATRA_INDEX[nakshatraIndex],
    varna: VARNA_BY_SIGN[moonSign],
    padaNavamsa: navamsaSign,
    nameSyllable: NAKSHATRA_SYLLABLES[nakshatraIndex][pada - 1],
    allSyllables: NAKSHATRA_SYLLABLES[nakshatraIndex],
    summary: kb?.summary ?? null,
    detailed: kb?.detailed ?? null,
    traits: kb?.traits ?? [],
  };
}

// ---------------------------------------------------------------------------
// Full Vimshottari tree: every Mahadasha with its nine Antardashas
// ---------------------------------------------------------------------------
const YEAR_MS = 365.25636 * 864e5;

export function antardashas(maha: { lord: KundliPlanet; startDate: string; endDate: string }, fullStart?: string) {
  // Sub-periods are proportioned over the full Mahadasha length; the first
  // Mahadasha's balance at birth starts part-way through, so its earlier
  // sub-periods are clipped to the birth date.
  const lordIdx = DASHA_ORDER.indexOf(maha.lord);
  const fullYears = DASHA_YEARS[maha.lord];
  const end = new Date(maha.endDate).getTime();
  let t = end - fullYears * YEAR_MS;
  const clipStart = new Date(fullStart ?? maha.startDate).getTime();
  const out: { lord: KundliPlanet; startDate: string; endDate: string }[] = [];
  for (let i = 0; i < 9; i++) {
    const lord = DASHA_ORDER[(lordIdx + i) % 9];
    const len = ((fullYears * DASHA_YEARS[lord]) / 120) * YEAR_MS;
    const s = t;
    const e = t + len;
    t = e;
    if (e <= clipStart) continue;
    out.push({ lord, startDate: new Date(Math.max(s, clipStart)).toISOString(), endDate: new Date(e).toISOString() });
  }
  return out;
}

export function pratyantardashas(maha: KundliPlanet, antar: { lord: KundliPlanet; startDate: string; endDate: string }) {
  const antarFullYears = (DASHA_YEARS[maha] * DASHA_YEARS[antar.lord]) / 120;
  const end = new Date(antar.endDate).getTime();
  let t = end - antarFullYears * YEAR_MS;
  const clip = new Date(antar.startDate).getTime();
  const idx = DASHA_ORDER.indexOf(antar.lord);
  const out: { lord: KundliPlanet; startDate: string; endDate: string }[] = [];
  for (let i = 0; i < 9; i++) {
    const lord = DASHA_ORDER[(idx + i) % 9];
    const len = ((antarFullYears * DASHA_YEARS[lord]) / 120) * YEAR_MS;
    const s = t;
    const e = t + len;
    t = e;
    if (e <= clip) continue;
    out.push({ lord, startDate: new Date(Math.max(s, clip)).toISOString(), endDate: new Date(e).toISOString() });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gemstones by life goal (Lagna-based convention)
// ---------------------------------------------------------------------------
const GOAL_HOUSES: { goal: string; house: number; why: string }[] = [
  { goal: 'Overall wellbeing (life stone)', house: 1, why: 'the Lagna lord represents the self as a whole' },
  { goal: 'Fortune and luck', house: 9, why: 'the 9th house is the house of fortune (bhagya)' },
  { goal: 'Career and status', house: 10, why: 'the 10th house is the house of karma and profession' },
  { goal: 'Wealth and savings', house: 2, why: 'the 2nd house governs accumulated wealth' },
  { goal: 'Income and gains', house: 11, why: 'the 11th house governs gains and fulfilment of desires' },
  { goal: 'Love and marriage', house: 7, why: 'the 7th house governs partnership' },
  { goal: 'Learning and children', house: 5, why: 'the 5th house governs intellect, creativity and children' },
];

export function gemstonesByGoal(ps: Placement[]) {
  const housesRuled = (pl: KundliPlanet) => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((h) => lordOfHouse(ps, h) === pl);
  return GOAL_HOUSES.map(({ goal, house, why }) => {
    const lord = lordOfHouse(ps, house) as Graha7;
    const ruled = housesRuled(lord);
    const alsoDusthana = ruled.filter((h) => DUSTHANA.includes(h) && h !== house);
    const d = dignity(lord, signOf(ps, lord));
    const g = buildGemstoneDefinition(lord as any);
    return {
      goal,
      house,
      lord,
      lordPlacement: `${TROPICAL_SIGNS[signOf(ps, lord)]}, house ${houseOf(ps, lord)} (${d})`,
      gemstone: g ? `${g.nameEnglish} (${g.nameHindi})` : null,
      substitute: g?.alternativeName ?? null,
      wear: g ? `${g.traditionalDay}, ${g.traditionalFinger}, ${g.traditionalMetal}` : null,
      why: `${lord} rules your ${ordinal(house)} house; ${why}.`,
      caution: alsoDusthana.length
        ? `${lord} also rules your ${alsoDusthana.map(ordinal).join(' and ')} house, which many astrologers treat as a reason to avoid strengthening it with a gem.`
        : null,
    };
  });
}

// ---------------------------------------------------------------------------
// Chaldean name number
// ---------------------------------------------------------------------------
const CHALDEAN: Record<string, number> = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1, B: 2, K: 2, R: 2, C: 3, G: 3, L: 3, S: 3, D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5, U: 6, V: 6, W: 6, O: 7, Z: 7, F: 8, P: 8,
};
export function chaldeanNameNumber(name: string) {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, '');
  const compound = letters.split('').reduce((a, c) => a + (CHALDEAN[c] ?? 0), 0);
  let n = compound;
  while (n > 9) n = String(n).split('').reduce((a, c) => a + Number(c), 0);
  return { compound, number: n, letters: letters.length };
}

/** Number friendship by ruling planet (Indian numerology convention). */
export const NUMBER_PLANETS = ['', 'Sun', 'Moon', 'Jupiter', 'Rahu', 'Mercury', 'Venus', 'Ketu', 'Saturn', 'Mars'] as const;
export function numberHarmony(a: number, b: number): 'friendly' | 'neutral' | 'challenging' {
  const pa = NUMBER_PLANETS[a] as string;
  const pb = NUMBER_PLANETS[b] as string;
  if (a === b) return 'friendly';
  const g7 = (p: string) => GRAHA7.includes(p as Graha7);
  if (g7(pa) && g7(pb)) {
    if (FRIENDS[pa as Graha7].includes(pb as Graha7)) return 'friendly';
    if (ENEMIES[pa as Graha7].includes(pb as Graha7)) return 'challenging';
    return 'neutral';
  }
  return 'neutral';
}

export { KENDRA, TRIKONA, DUSTHANA, signOf, houseOf };
