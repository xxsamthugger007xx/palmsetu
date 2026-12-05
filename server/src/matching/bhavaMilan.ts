import { MatchChartFacts, BhavaMilanResult, BhavaCategoryResult } from './types';
import { KundliPlanet } from '../astrology/engine';
import { RASHI_LORD, FRIENDS, BHAKOOT_BAD_DISTANCES, rashiDistance } from './gunaMilan';

/**
 * Bhava Milan (house matching, 30 points). All categories require a full
 * D1 chart (real ascendant + whole-sign houses) for BOTH profiles, since
 * every category reads actual house placements - with an unknown birth
 * time or missing birth coordinates there is no real ascendant to place
 * houses from, so this whole section is marked unavailable per-profile
 * rather than silently defaulting to a fabricated midnight/noon ascendant.
 *
 * Documented simplification: unlike Guna Milan, there is no single
 * universally-published point-table for "Bhava Milan" category scoring
 * (sources vary on exactly how many points each house-relationship nets).
 * The rules below are a deliberately real-placement-driven, reviewable
 * design: each category is a deterministic function of actual planets'
 * houses/signs in both charts (never a fixed/arbitrary number), built as a
 * configurable array per the task's design guidance, but the exact point
 * weighting per rule within a category should be treated as a best-effort
 * standard approximation pending review against a specific source.
 */

const BENEFICS: KundliPlanet[] = ['Jupiter', 'Venus'];
const MALEFICS: KundliPlanet[] = ['Mars', 'Saturn', 'Rahu', 'Ketu'];

function planetsInHouse(facts: MatchChartFacts, house: number): KundliPlanet[] {
  if (!facts.houses) return [];
  return (Object.keys(facts.houses.placements) as KundliPlanet[]).filter(
    (p) => facts.houses!.placements[p].house === house,
  );
}

interface BhavaCategoryDef {
  name: string;
  maxPoints: number;
  compute: (a: MatchChartFacts, b: MatchChartFacts) => { obtainedPoints: number; basis: string };
}

const CATEGORIES: BhavaCategoryDef[] = [
  {
    name: '7th House (Marriage House)',
    maxPoints: 6,
    compute: (a, b) => {
      let score = 0;
      const parts: string[] = [];
      for (const [label, facts] of [['A', a], ['B', b]] as const) {
        const occupants = planetsInHouse(facts, 7);
        const beneficCount = occupants.filter((p) => BENEFICS.includes(p)).length;
        const hasMalefic = occupants.some((p) => MALEFICS.includes(p));
        const sub = Math.min(beneficCount, 2) + (hasMalefic ? 0 : 1); // up to 3 per chart
        score += sub;
        parts.push(`Profile ${label}: 7th house occupants [${occupants.join(', ') || 'none'}]`);
      }
      return { obtainedPoints: score, basis: parts.join('; ') };
    },
  },
  {
    name: 'Relationship with Spouse',
    maxPoints: 6,
    compute: (a, b) => {
      // Venus (natural spouse-significator) in good houses (1,5,7,9,11) from
      // the OTHER chart's ascendant, cross-checked both ways.
      const GOOD_HOUSES_FROM_ASC = new Set([1, 5, 7, 9, 11]);
      const venusHouseOfBInA = ((Math.floor(b.planetLongitudes.Venus / 30) - a.houses!.ascendantSignIndex + 12) % 12) + 1;
      const venusHouseOfAInB = ((Math.floor(a.planetLongitudes.Venus / 30) - b.houses!.ascendantSignIndex + 12) % 12) + 1;
      const score =
        (GOOD_HOUSES_FROM_ASC.has(venusHouseOfBInA) ? 3 : 1) + (GOOD_HOUSES_FROM_ASC.has(venusHouseOfAInB) ? 3 : 1);
      return {
        obtainedPoints: score,
        basis: `Profile B's Venus falls in house ${venusHouseOfBInA} from Profile A's Ascendant; Profile A's Venus falls in house ${venusHouseOfAInB} from Profile B's Ascendant`,
      };
    },
  },
  {
    name: 'Relationship with Family',
    maxPoints: 5,
    compute: (a, b) => {
      const familyHouses = [2, 4, 11];
      let score = 0;
      const parts: string[] = [];
      for (const [label, facts] of [['A', a], ['B', b]] as const) {
        const beneficsInFamilyHouses = familyHouses.flatMap((h) => planetsInHouse(facts, h)).filter((p) => BENEFICS.includes(p));
        score += Math.min(beneficsInFamilyHouses.length, 2.5);
        parts.push(`Profile ${label}: benefics in 2nd/4th/11th houses [${beneficsInFamilyHouses.join(', ') || 'none'}]`);
      }
      return { obtainedPoints: Math.round(score * 100) / 100, basis: parts.join('; ') };
    },
  },
  {
    name: '12th House (Intimacy)',
    maxPoints: 5,
    compute: (a, b) => {
      let score = 0;
      const parts: string[] = [];
      for (const [label, facts] of [['A', a], ['B', b]] as const) {
        const occupants = planetsInHouse(facts, 12);
        const hasRelevant = occupants.includes('Venus') || occupants.includes('Mars');
        score += hasRelevant ? 2.5 : 1;
        parts.push(`Profile ${label}: 12th house occupants [${occupants.join(', ') || 'none'}]`);
      }
      return { obtainedPoints: score, basis: parts.join('; ') };
    },
  },
  {
    name: 'Janma Kundali Ascendant / Navamsa Ascendant',
    maxPoints: 8,
    compute: (a, b) => {
      const d1 = rashiDistance(a.houses!.ascendantSignIndex, b.houses!.ascendantSignIndex);
      const d1Reverse = rashiDistance(b.houses!.ascendantSignIndex, a.houses!.ascendantSignIndex);
      const d9SameOrFriendly = (() => {
        const signA = a.houses!.navamsaAscendantSignIndex;
        const signB = b.houses!.navamsaAscendantSignIndex;
        if (signA === signB) return 'same';
        const lordA = RASHI_LORD[(['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] as const)[signA]];
        const lordB = RASHI_LORD[(['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] as const)[signB]];
        if (lordA === lordB) return 'same-lord';
        if (FRIENDS[lordA].includes(lordB) && FRIENDS[lordB].includes(lordA)) return 'mutual-friends';
        return 'other';
      })();
      const d1Bad = BHAKOOT_BAD_DISTANCES.has(d1) || BHAKOOT_BAD_DISTANCES.has(d1Reverse);
      let score = d1Bad ? 2 : 4; // Janma (D1) ascendant half, max 4
      score += d9SameOrFriendly === 'same' ? 4 : d9SameOrFriendly === 'same-lord' || d9SameOrFriendly === 'mutual-friends' ? 3 : 1; // Navamsa ascendant half, max 4
      return {
        obtainedPoints: score,
        basis: `D1 Ascendant distance A->B=${d1}, B->A=${d1Reverse} (${d1Bad ? 'inauspicious' : 'auspicious'}); D9 Navamsa Ascendant relationship: ${d9SameOrFriendly}`,
      };
    },
  },
];

export function calculateBhavaMilan(a: MatchChartFacts, b: MatchChartFacts): BhavaMilanResult {
  const bothFull = a.fullChartAvailable && b.fullChartAvailable;
  const categories: BhavaCategoryResult[] = CATEGORIES.map((def) => {
    if (!bothFull) {
      const missing = [!a.fullChartAvailable ? 'Profile A' : null, !b.fullChartAvailable ? 'Profile B' : null].filter(Boolean).join(' and ');
      return {
        name: def.name,
        maxPoints: def.maxPoints,
        result: { available: false, reason: `Requires an exact birth time and birth location for ${missing} to compute a real Ascendant/houses.` },
      };
    }
    const { obtainedPoints, basis } = def.compute(a, b);
    return { name: def.name, maxPoints: def.maxPoints, result: { available: true, obtainedPoints, basis } };
  });

  const available = categories.filter((c) => c.result.available) as (BhavaCategoryResult & { result: { available: true; obtainedPoints: number } })[];
  const unavailable = categories.filter((c) => !c.result.available);

  return {
    totalMax: 30,
    totalObtained: Math.round(available.reduce((s, c) => s + c.result.obtainedPoints, 0) * 100) / 100,
    unavailableMax: unavailable.reduce((s, c) => s + c.maxPoints, 0),
    categories,
  };
}
