import { MatchChartFacts, GrahaMilanResult, GrahaCategoryResult } from './types';
import { FRIENDS } from './gunaMilan';

/**
 * Graha Milan (30 points): synastry-style scoring based on the real angular
 * separation between named planets across the two charts' sidereal
 * longitudes - never a fabricated number. Documented simplification: unlike
 * Guna Milan (which has universally-published rule tables), there is no
 * single canonical source for turning a planet-to-planet angular
 * relationship into a 0-N point Graha Milan score; the aspect categories
 * and the resulting score fractions below follow the standard Western/
 * Vedic synastry aspect set (conjunction, sextile, square, trine,
 * opposition) with orbs, which is the most commonly used approach in
 * compatibility software for this specific sub-score, but should be
 * reviewed against whatever source methodology this feature ultimately
 * cites.
 */

function angularSeparation(lonA: number, lonB: number): number {
  const diff = Math.abs(lonA - lonB) % 360;
  return diff > 180 ? 360 - diff : diff;
}

type AspectName = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition' | 'none';

function classifyAspect(sep: number): { aspect: AspectName; strength: number } {
  const within = (center: number, orb: number) => Math.abs(sep - center) <= orb;
  if (within(0, 10)) return { aspect: 'conjunction', strength: 1 };
  if (within(120, 8)) return { aspect: 'trine', strength: 1 };
  if (within(60, 6)) return { aspect: 'sextile', strength: 0.75 };
  if (within(180, 8)) return { aspect: 'opposition', strength: 0.5 };
  if (within(90, 6)) return { aspect: 'square', strength: 0.25 };
  return { aspect: 'none', strength: 0.4 }; // mild baseline for a non-major-aspect relationship
}

function scorePlanetPair(
  name: string,
  maxPoints: number,
  lonAtoB: { labelA: string; lonA: number; labelB: string; lonB: number },
): GrahaCategoryResult {
  const sep = angularSeparation(lonAtoB.lonA, lonAtoB.lonB);
  const { aspect, strength } = classifyAspect(sep);
  const obtained = Math.round(maxPoints * strength * 100) / 100;
  return {
    name,
    maxPoints,
    result: {
      available: true,
      obtainedPoints: obtained,
      basis: `${lonAtoB.labelA} (Profile A) at ${lonAtoB.lonA.toFixed(1)}deg, ${lonAtoB.labelB} (Profile B) at ${lonAtoB.lonB.toFixed(1)}deg - separation ${sep.toFixed(1)}deg (${aspect})`,
    },
  };
}

type AtmakarakaPlanet = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn';
const ATMAKARAKA_CANDIDATES: AtmakarakaPlanet[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

/** Atmakaraka = among Sun..Saturn (excluding Rahu/Ketu, per most traditions),
 * the planet at the highest degree within its own sign (0-30deg). */
function computeAtmakaraka(facts: MatchChartFacts): { planet: AtmakarakaPlanet; degreeInSign: number } {
  let best: AtmakarakaPlanet = 'Sun';
  let bestDeg = -1;
  for (const p of ATMAKARAKA_CANDIDATES) {
    const lon = facts.planetLongitudes[p];
    const deg = lon % 30;
    if (deg > bestDeg) {
      bestDeg = deg;
      best = p;
    }
  }
  return { planet: best, degreeInSign: bestDeg };
}

function relation(x: AtmakarakaPlanet, y: AtmakarakaPlanet): 'friend' | 'enemy' | 'neutral' {
  if (x === y) return 'friend';
  if (FRIENDS[x].includes(y)) return 'friend';
  return FRIENDS[y].includes(x) ? 'friend' : 'neutral';
}

export function calculateGrahaMilan(a: MatchChartFacts, b: MatchChartFacts): GrahaMilanResult {
  const categories: GrahaCategoryResult[] = [];

  categories.push(
    scorePlanetPair('Venus-Mars (Physical Attraction)', 8, {
      labelA: 'Venus', lonA: a.planetLongitudes.Venus, labelB: 'Mars', lonB: b.planetLongitudes.Mars,
    }),
  );

  categories.push(
    scorePlanetPair('Sun-Moon (Mental Attraction)', 8, {
      labelA: 'Sun', lonA: a.planetLongitudes.Sun, labelB: 'Moon', lonB: b.planetLongitudes.Moon,
    }),
  );

  // Ego & Emotional Balance: average of Rahu-Ketu and Sun-Moon cross angles (max 6, so 3 each).
  const rahuKetu = scorePlanetPair('Rahu-Ketu (Ego Balance)', 3, {
    labelA: 'Rahu', lonA: a.planetLongitudes.Rahu, labelB: 'Ketu', lonB: b.planetLongitudes.Ketu,
  });
  const sunMoonBalance = scorePlanetPair('Sun-Moon (Emotional Balance)', 3, {
    labelA: 'Sun', lonA: a.planetLongitudes.Sun, labelB: 'Moon', lonB: b.planetLongitudes.Moon,
  });
  const egoBasis = `${rahuKetu.result.available ? rahuKetu.result.basis : ''}; ${sunMoonBalance.result.available ? sunMoonBalance.result.basis : ''}`;
  categories.push({
    name: 'Rahu-Ketu & Sun-Moon (Ego & Emotional Balance)',
    maxPoints: 6,
    result: {
      available: true,
      obtainedPoints: Math.round((((rahuKetu.result as any).obtainedPoints + (sunMoonBalance.result as any).obtainedPoints)) * 100) / 100,
      basis: egoBasis,
    },
  });

  categories.push(
    scorePlanetPair('Jupiter-Mars (Conflict Management)', 4, {
      labelA: 'Jupiter', lonA: a.planetLongitudes.Jupiter, labelB: 'Mars', lonB: b.planetLongitudes.Mars,
    }),
  );

  // Atmakaraka (Soul Connection, max 4): degree-sensitive, so requires a
  // known birth time for both profiles (see types.ts/index.ts for how
  // fullChartAvailable/birthTimeKnown are derived). The "highest degree in
  // own sign" comparison can flip to the wrong planet if a profile's Moon
  // degree is only approximated (birth time unknown), since the Moon moves
  // ~13deg/day - so this sub-score is marked unavailable rather than
  // silently computed from a midday-approximated chart.
  if (!a.birthTimeKnown || !b.birthTimeKnown) {
    const missing = [!a.birthTimeKnown ? 'Profile A' : null, !b.birthTimeKnown ? 'Profile B' : null].filter(Boolean).join(' and ');
    categories.push({
      name: 'Atmakaraka (Soul Connection)',
      maxPoints: 4,
      result: { available: false, reason: `Requires an exact birth time for ${missing} - Atmakaraka depends on precise planetary degree, which is not reliable without it.` },
    });
  } else {
    const akA = computeAtmakaraka(a);
    const akB = computeAtmakaraka(b);
    const rel = relation(akA.planet, akB.planet);
    const score = akA.planet === akB.planet ? 4 : rel === 'friend' ? 3 : rel === 'neutral' ? 2 : 0;
    categories.push({
      name: 'Atmakaraka (Soul Connection)',
      maxPoints: 4,
      result: {
        available: true,
        obtainedPoints: score,
        basis: `Profile A Atmakaraka: ${akA.planet} (${akA.degreeInSign.toFixed(1)}deg in sign), Profile B Atmakaraka: ${akB.planet} (${akB.degreeInSign.toFixed(1)}deg in sign) - ${akA.planet === akB.planet ? 'same planet' : rel}`,
      },
    });
  }

  const available = categories.filter((c) => c.result.available) as (GrahaCategoryResult & { result: { available: true; obtainedPoints: number } })[];
  const unavailable = categories.filter((c) => !c.result.available);

  return {
    totalMax: 30,
    totalObtained: Math.round(available.reduce((s, c) => s + c.result.obtainedPoints, 0) * 100) / 100,
    unavailableMax: unavailable.reduce((s, c) => s + c.maxPoints, 0),
    categories,
  };
}
