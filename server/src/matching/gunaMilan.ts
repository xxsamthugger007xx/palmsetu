import { TropicalSign, TROPICAL_SIGNS } from '../astrology/engine';
import { MatchChartFacts, GunaMilanResult, KootaResult } from './types';

/**
 * Ashtakoota (36-point) Guna Milan. Each koota below implements the
 * standard, traditionally published rule table for that koota, driven only
 * by each profile's real (ephemeris-computed) Moon rashi and birth
 * nakshatra - never a fabricated or hand-picked score. Where a traditional
 * sub-rule is genuinely ambiguous across sources, the most commonly
 * documented version is used and the simplification is called out in a
 * comment at that spot.
 */

const SIGN_INDEX: Record<TropicalSign, number> = TROPICAL_SIGNS.reduce(
  (acc, s, i) => ({ ...acc, [s]: i }),
  {} as Record<TropicalSign, number>,
);

// --- 1. Varna (max 1) ------------------------------------------------------
// Four varnas by rashi, in social-hierarchy order Brahmin > Kshatriya > Vaishya > Shudra.
export const VARNA_BY_SIGN: Record<TropicalSign, 'Brahmin' | 'Kshatriya' | 'Vaishya' | 'Shudra'> = {
  Cancer: 'Brahmin', Scorpio: 'Brahmin', Pisces: 'Brahmin',
  Aries: 'Kshatriya', Leo: 'Kshatriya', Sagittarius: 'Kshatriya',
  Taurus: 'Vaishya', Virgo: 'Vaishya', Capricorn: 'Vaishya',
  Gemini: 'Shudra', Libra: 'Shudra', Aquarius: 'Shudra',
};
const VARNA_RANK = { Brahmin: 4, Kshatriya: 3, Vaishya: 2, Shudra: 1 };

function varnaKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const va = VARNA_BY_SIGN[a.moonSign];
  const vb = VARNA_BY_SIGN[b.moonSign];
  // Traditional rule: full point when the groom's (profile A, by convention)
  // varna rank is >= the bride's (profile B); otherwise 0. Documented
  // simplification: this app does not track a "groom/bride" role on
  // BirthProfile, so profile A is treated as the groom-role slot by
  // convention, matching how most matching calculators apply this rule.
  const obtained = VARNA_RANK[va] >= VARNA_RANK[vb] ? 1 : 0;
  return { name: 'Varna', maxPoints: 1, obtainedPoints: obtained, basis: `Profile A: ${va} varna (${a.moonSign}), Profile B: ${vb} varna (${b.moonSign})` };
}

// --- 2. Vashya (max 2) -----------------------------------------------------
// Rashi-level (not pada-split) Vashya classification. Documented
// simplification: several traditional sources split a handful of signs by
// degree within the sign (e.g. first/second half of Sagittarius or
// Capricorn going to a different Vashya group); this implementation uses
// the common whole-sign classification instead of a degree-split one.
type VashyaGroup = 'Chatushpad' | 'Manava' | 'Jalachar' | 'Vanachar' | 'Keeta';
const VASHYA_BY_SIGN: Record<TropicalSign, VashyaGroup> = {
  Aries: 'Chatushpad', Taurus: 'Chatushpad', Capricorn: 'Chatushpad',
  Gemini: 'Manava', Virgo: 'Manava', Libra: 'Manava', Aquarius: 'Manava', Sagittarius: 'Manava',
  Cancer: 'Jalachar', Pisces: 'Jalachar',
  Leo: 'Vanachar',
  Scorpio: 'Keeta',
};
// Symmetric compatibility matrix (0-2), standard published Vashya table.
const VASHYA_SCORE: Record<VashyaGroup, Record<VashyaGroup, number>> = {
  Chatushpad: { Chatushpad: 2, Manava: 0.5, Jalachar: 1, Vanachar: 0, Keeta: 1 },
  Manava: { Chatushpad: 0.5, Manava: 2, Jalachar: 1, Vanachar: 0.5, Keeta: 1 },
  Jalachar: { Chatushpad: 1, Manava: 1, Jalachar: 2, Vanachar: 0, Keeta: 1 },
  Vanachar: { Chatushpad: 0, Manava: 0.5, Jalachar: 0, Vanachar: 2, Keeta: 0 },
  Keeta: { Chatushpad: 1, Manava: 1, Jalachar: 1, Vanachar: 0, Keeta: 2 },
};

function vashyaKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const ga = VASHYA_BY_SIGN[a.moonSign];
  const gb = VASHYA_BY_SIGN[b.moonSign];
  return { name: 'Vashya', maxPoints: 2, obtainedPoints: VASHYA_SCORE[ga][gb], basis: `Profile A: ${ga} Vashya (${a.moonSign}), Profile B: ${gb} Vashya (${b.moonSign})` };
}

// --- 3. Tara (max 3) --------------------------------------------------------
// Nakshatra-count ("Tara") from each partner's nakshatra to the other's,
// counted 1-9 cyclically (positions repeat every 9 nakshatras): 1 Janma,
// 2 Sampat, 3 Vipat, 4 Kshema, 5 Pratyari, 6 Sadhaka, 7 Naidhana, 8 Mitra,
// 9 Parama Mitra. Odd positions (1,3,5,7) are inauspicious, even + 9 are
// auspicious. Score is computed in both directions (A->B and B->A) and
// summed, 1.5 points per auspicious direction.
function taraPosition(fromIdx: number, toIdx: number): number {
  const count = ((toIdx - fromIdx + 27) % 27) + 1; // 1-27
  return ((count - 1) % 9) + 1; // 1-9
}
function taraIsAuspicious(position: number): boolean {
  return position === 2 || position === 4 || position === 6 || position === 8 || position === 9;
}

function taraKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const posAB = taraPosition(a.moonNakshatraIndex, b.moonNakshatraIndex);
  const posBA = taraPosition(b.moonNakshatraIndex, a.moonNakshatraIndex);
  const score = (taraIsAuspicious(posAB) ? 1.5 : 0) + (taraIsAuspicious(posBA) ? 1.5 : 0);
  return {
    name: 'Tara', maxPoints: 3, obtainedPoints: score,
    basis: `Profile A: ${a.moonNakshatra} -> Profile B: ${b.moonNakshatra} is Tara position ${posAB} (${taraIsAuspicious(posAB) ? 'auspicious' : 'inauspicious'}); reverse is position ${posBA} (${taraIsAuspicious(posBA) ? 'auspicious' : 'inauspicious'})`,
  };
}

// --- 4. Yoni (max 4) ---------------------------------------------------------
// Each nakshatra's animal symbol (standard 27-nakshatra -> 14-animal list).
type YoniAnimal = 'Horse' | 'Elephant' | 'Sheep' | 'Serpent' | 'Dog' | 'Cat' | 'Rat' | 'Cow' | 'Buffalo' | 'Tiger' | 'Deer' | 'Monkey' | 'Mongoose' | 'Lion';
export const YONI_BY_NAKSHATRA_INDEX: YoniAnimal[] = [
  // Ashwini..Revati. Standard table: Uttara Ashadha = Mongoose, Shravana = Monkey,
  // Dhanishta = Lion, Shatabhisha = Horse, Purva Bhadrapada = Lion, Uttara Bhadrapada = Cow.
  'Horse', 'Elephant', 'Sheep', 'Serpent', 'Serpent', 'Dog', 'Cat',
  'Sheep', 'Cat', 'Rat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Buffalo',
  'Tiger', 'Deer', 'Deer', 'Dog', 'Monkey', 'Mongoose', 'Monkey', 'Lion',
  'Horse', 'Lion', 'Cow', 'Elephant',
];
// Natural enemy pairs (traditional list) score 0; everything else defaults
// to 2 (neutral) unless same animal (4) or a documented friendly pair (3).
const YONI_ENEMY_PAIRS: [YoniAnimal, YoniAnimal][] = [
  ['Rat', 'Cat'], ['Serpent', 'Mongoose'], ['Cow', 'Tiger'], ['Buffalo', 'Horse'],
  ['Dog', 'Deer'], ['Sheep', 'Monkey'], ['Elephant', 'Lion'],
];
const YONI_FRIEND_PAIRS: [YoniAnimal, YoniAnimal][] = [
  ['Horse', 'Elephant'], ['Sheep', 'Elephant'], ['Serpent', 'Rat'],
  ['Dog', 'Sheep'], ['Cow', 'Horse'], ['Monkey', 'Mongoose'], ['Deer', 'Buffalo'],
];
function pairMatches(list: [YoniAnimal, YoniAnimal][], x: YoniAnimal, y: YoniAnimal): boolean {
  return list.some(([p, q]) => (p === x && q === y) || (p === y && q === x));
}
function yoniKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const ya = YONI_BY_NAKSHATRA_INDEX[a.moonNakshatraIndex];
  const yb = YONI_BY_NAKSHATRA_INDEX[b.moonNakshatraIndex];
  let score: number;
  if (ya === yb) score = 4;
  else if (pairMatches(YONI_ENEMY_PAIRS, ya, yb)) score = 0;
  else if (pairMatches(YONI_FRIEND_PAIRS, ya, yb)) score = 3;
  else score = 2;
  return { name: 'Yoni', maxPoints: 4, obtainedPoints: score, basis: `Profile A: ${ya} yoni (${a.moonNakshatra}), Profile B: ${yb} yoni (${b.moonNakshatra})` };
}

// --- 5. Graha Maitri (max 5) -------------------------------------------------
type Graha7 = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn';
const RASHI_LORD: Record<TropicalSign, Graha7> = {
  Aries: 'Mars', Scorpio: 'Mars',
  Taurus: 'Venus', Libra: 'Venus',
  Gemini: 'Mercury', Virgo: 'Mercury',
  Cancer: 'Moon',
  Leo: 'Sun',
  Sagittarius: 'Jupiter', Pisces: 'Jupiter',
  Capricorn: 'Saturn', Aquarius: 'Saturn',
};
// Standard Parashari natural-friendship table.
const FRIENDS: Record<Graha7, Graha7[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
};
export const ENEMIES: Record<Graha7, Graha7[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
};
function relation(x: Graha7, y: Graha7): 'friend' | 'enemy' | 'neutral' {
  if (x === y) return 'friend';
  if (FRIENDS[x].includes(y)) return 'friend';
  if (ENEMIES[x].includes(y)) return 'enemy';
  return 'neutral';
}
function grahaMaitriKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const la = RASHI_LORD[a.moonSign];
  const lb = RASHI_LORD[b.moonSign];
  const relAB = relation(la, lb);
  const relBA = relation(lb, la);
  // Standard 0/1/2/3/4/5 scale per the combined mutual relationship.
  let score: number;
  if (la === lb) score = 5;
  else if (relAB === 'friend' && relBA === 'friend') score = 5;
  else if ((relAB === 'friend' && relBA === 'neutral') || (relBA === 'friend' && relAB === 'neutral')) score = 4;
  else if (relAB === 'neutral' && relBA === 'neutral') score = 3;
  else if ((relAB === 'friend' && relBA === 'enemy') || (relBA === 'friend' && relAB === 'enemy')) score = 1;
  else if ((relAB === 'neutral' && relBA === 'enemy') || (relBA === 'neutral' && relAB === 'enemy')) score = 0.5;
  else score = 0; // mutual enemy
  return { name: 'Graha Maitri', maxPoints: 5, obtainedPoints: score, basis: `Profile A: Moon sign lord ${la} (${a.moonSign}), Profile B: Moon sign lord ${lb} (${b.moonSign})` };
}

// --- 6. Gana (max 6) ----------------------------------------------------------
type Gana = 'Deva' | 'Manushya' | 'Rakshasa';
const GANA_BY_NAKSHATRA_INDEX: Gana[] = [
  // Ashwini..Revati. Ardra is Manushya and Chitra is Rakshasa in the standard table.
  'Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya', 'Deva',
  'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa',
  'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya',
  'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva',
];
// Standard groom(row)/bride(column) Gana table. Documented simplification:
// this traditional table is defined by groom/bride role, not by a tracked
// gender field on BirthProfile - as with Varna above, profile A is treated
// as the groom-role slot by convention.
const GANA_TABLE: Record<Gana, Record<Gana, number>> = {
  Deva: { Deva: 6, Manushya: 5, Rakshasa: 1 },
  Manushya: { Deva: 6, Manushya: 6, Rakshasa: 0 },
  Rakshasa: { Deva: 0, Manushya: 0, Rakshasa: 6 },
};
function ganaKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const ga = GANA_BY_NAKSHATRA_INDEX[a.moonNakshatraIndex];
  const gb = GANA_BY_NAKSHATRA_INDEX[b.moonNakshatraIndex];
  return { name: 'Gana', maxPoints: 6, obtainedPoints: GANA_TABLE[ga][gb], basis: `Profile A: ${ga} Gana (${a.moonNakshatra}), Profile B: ${gb} Gana (${b.moonNakshatra})` };
}

// --- 7. Bhakoot (max 7) --------------------------------------------------------
/** Rashi-count distance (1-12) from signA to signB. */
export function rashiDistance(signIndexFrom: number, signIndexTo: number): number {
  return ((signIndexTo - signIndexFrom + 12) % 12) + 1;
}
const BHAKOOT_BAD_DISTANCES = new Set([6, 8, 2, 12, 5, 9]);
function bhakootKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const dAB = rashiDistance(a.moonSignIndex, b.moonSignIndex);
  const dBA = rashiDistance(b.moonSignIndex, a.moonSignIndex);
  const bad = BHAKOOT_BAD_DISTANCES.has(dAB) || BHAKOOT_BAD_DISTANCES.has(dBA);
  // Documented simplification: the traditional cancellation exception ("if
  // the two Moon-sign lords are the same planet or are mutual friends, the
  // Bhakoot dosha is cancelled/reduced") is implemented using the same
  // friendship table as Graha Maitri above, rather than a separately
  // sourced Bhakoot-specific exception list (sources vary on the exact
  // cancellation wording).
  let score = bad ? 0 : 7;
  let cancelled = false;
  if (bad) {
    const la = RASHI_LORD[a.moonSign];
    const lb = RASHI_LORD[b.moonSign];
    if (la === lb || (FRIENDS[la].includes(lb) && FRIENDS[lb].includes(la))) {
      score = 7;
      cancelled = true;
    }
  }
  return {
    name: 'Bhakoot', maxPoints: 7, obtainedPoints: score,
    basis: `Moon-sign distance A->B is ${dAB}, B->A is ${dBA} (${bad ? 'inauspicious distance' : 'auspicious distance'})${cancelled ? '; cancelled by same/mutually-friendly Moon-sign lords' : ''}`,
  };
}

// --- 8. Nadi (max 8) ------------------------------------------------------------
type Nadi = 'Adi' | 'Madhya' | 'Antya';
const NADI_BY_NAKSHATRA_INDEX: Nadi[] = [
  // The Nadi sequence zig-zags (Adi, Madhya, Antya, Antya, Madhya, Adi, ...), it does
  // not simply repeat every three nakshatras. Standard table:
  // Adi: Ashwini, Ardra, Punarvasu, U.Phalguni, Hasta, Jyeshtha, Mula, Shatabhisha, P.Bhadrapada
  // Madhya: Bharani, Mrigashira, Pushya, P.Phalguni, Chitra, Anuradha, P.Ashadha, Dhanishta, U.Bhadrapada
  // Antya: Krittika, Rohini, Ashlesha, Magha, Swati, Vishakha, U.Ashadha, Shravana, Revati
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
  'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi',
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
];
function nadiKoota(a: MatchChartFacts, b: MatchChartFacts): KootaResult {
  const na = NADI_BY_NAKSHATRA_INDEX[a.moonNakshatraIndex];
  const nb = NADI_BY_NAKSHATRA_INDEX[b.moonNakshatraIndex];
  const sameNadi = na === nb;
  // Documented simplification: some regional traditions exempt the
  // "same nakshatra but different pada/charan" case from Nadi dosha even
  // when the Nadi classification is the same (since Nadi is defined per
  // nakshatra, same nakshatra always implies same Nadi, so this exception
  // can never actually trigger under the standard per-nakshatra Nadi
  // table used here). We do not apply a separate exception for this case -
  // flagging it explicitly rather than inventing a carve-out that isn't
  // traceable to the standard table.
  const score = sameNadi ? 0 : 8;
  return { name: 'Nadi', maxPoints: 8, obtainedPoints: score, basis: `Profile A: ${na} Nadi (${a.moonNakshatra}), Profile B: ${nb} Nadi (${b.moonNakshatra})` };
}

export function calculateGunaMilan(a: MatchChartFacts, b: MatchChartFacts): GunaMilanResult {
  const kootas = [
    varnaKoota(a, b),
    vashyaKoota(a, b),
    taraKoota(a, b),
    yoniKoota(a, b),
    grahaMaitriKoota(a, b),
    ganaKoota(a, b),
    bhakootKoota(a, b),
    nadiKoota(a, b),
  ];
  return {
    totalMax: 36,
    totalObtained: Math.round(kootas.reduce((s, k) => s + k.obtainedPoints, 0) * 100) / 100,
    kootas,
  };
}

// Exported for reuse by doshas.ts (Nadi Dosha / Bhakoot Dosha reuse this exact classification).
export { NADI_BY_NAKSHATRA_INDEX, GANA_BY_NAKSHATRA_INDEX, RASHI_LORD, FRIENDS, BHAKOOT_BAD_DISTANCES };
