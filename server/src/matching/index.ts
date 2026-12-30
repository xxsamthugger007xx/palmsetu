import { BirthProfile } from '../types/astrology';
import {
  birthInstantUtc,
  moonLongitude,
  siderealLongitude,
  nakshatraFromSidereal,
  TROPICAL_SIGNS,
  NAKSHATRAS,
  computeKundli,
  computePlanetSiderealPositions,
  KundliPlanet,
  ENGINE_VERSION,
} from '../astrology/engine';
import { navamsaSignIndex } from './navamsa';
import { MatchChartFacts, MatchCalculationResult } from './types';
import { calculateGunaMilan } from './gunaMilan';
import { calculateBhavaMilan } from './bhavaMilan';
import { calculateGrahaMilan } from './grahaMilan';
import { calculateDoshas } from './doshas';

export * from './types';
export { calculateGunaMilan } from './gunaMilan';
export { calculateBhavaMilan } from './bhavaMilan';
export { calculateGrahaMilan } from './grahaMilan';
export { calculateDoshas } from './doshas';

/**
 * Builds the shared, pre-computed fact set a BirthProfile needs for every
 * matching sub-module. This is the single place that decides whether a
 * profile has a "full chart" (real Ascendant + whole-sign houses, which
 * need an exact birth time AND birth coordinates) - every unavailable-state
 * decision downstream (Bhava Milan, house-based Mangal Dosha, Atmakaraka)
 * traces back to `fullChartAvailable`/`birthTimeKnown` set here, never a
 * silently-defaulted fake time.
 */
export function buildChartFacts(profile: BirthProfile, label: 'A' | 'B'): MatchChartFacts {
  const birthTimeKnown = profile.birthTime !== null;
  const hasCoords = profile.birthLatitude !== null && profile.birthLongitude !== null;
  const fullChartAvailable = birthTimeKnown && hasCoords;

  const date = birthInstantUtc(profile.birthDate, profile.birthTime, profile.timezone);
  const moonElon = moonLongitude(date);
  const moonSidereal = siderealLongitude(moonElon, date);
  const moonSignIndex = Math.floor(moonSidereal / 30);
  const { nakshatra, pada } = nakshatraFromSidereal(moonSidereal);
  const moonNakshatraIndex = NAKSHATRAS.indexOf(nakshatra);

  const planetPositions = computePlanetSiderealPositions(date);
  const planetLongitudes = planetPositions.reduce(
    (acc, p) => ({ ...acc, [p.planet]: p.siderealLongitude }),
    {} as MatchChartFacts['planetLongitudes'],
  );

  let houses: MatchChartFacts['houses'];
  if (fullChartAvailable) {
    const kundli = computeKundli({ date, latitude: profile.birthLatitude as number, longitude: profile.birthLongitude as number });
    const placements = {} as Record<KundliPlanet, { signIndex: number; house: number; degreeInSign: number }>;
    const navamsaSignIndexMap = {} as Record<KundliPlanet, number>;
    for (const p of kundli.placements) {
      const degreeInSign = p.degreeInSign.deg + p.degreeInSign.min / 60;
      placements[p.planet] = { signIndex: p.signIndex, house: p.house, degreeInSign };
      navamsaSignIndexMap[p.planet] = navamsaSignIndex(p.signIndex, degreeInSign);
    }
    houses = {
      ascendantSignIndex: placements.Lagna.signIndex,
      placements,
      navamsaSignIndex: navamsaSignIndexMap,
      navamsaAscendantSignIndex: navamsaSignIndexMap.Lagna,
    };
  }

  return {
    profileLabel: label,
    birthTimeKnown,
    fullChartAvailable,
    moonSign: TROPICAL_SIGNS[moonSignIndex],
    moonSignIndex,
    moonNakshatra: nakshatra,
    moonNakshatraIndex,
    moonNakshatraPada: pada,
    planetLongitudes,
    houses,
  };
}

/**
 * Single entry point: pure, deterministic Vedic marriage-matching
 * calculation from two real BirthProfiles. No AI, no randomness, no
 * persistence - every number returned traces back to a real computed
 * chart fact and a documented traditional rule (see gunaMilan.ts/
 * bhavaMilan.ts/grahaMilan.ts/doshas.ts for the exact tables and any
 * flagged simplifications).
 */
export function calculateMatch(profileA: BirthProfile, profileB: BirthProfile): MatchCalculationResult {
  const factsA = buildChartFacts(profileA, 'A');
  const factsB = buildChartFacts(profileB, 'B');

  return {
    engineVersion: `matching-1.0+${ENGINE_VERSION}`,
    gunaMilan: calculateGunaMilan(factsA, factsB),
    bhavaMilan: calculateBhavaMilan(factsA, factsB),
    grahaMilan: calculateGrahaMilan(factsA, factsB),
    doshas: calculateDoshas(factsA, factsB),
    dataQuality: {
      profileABirthTimeKnown: factsA.birthTimeKnown,
      profileBBirthTimeKnown: factsB.birthTimeKnown,
      profileAFullChartAvailable: factsA.fullChartAvailable,
      profileBFullChartAvailable: factsB.fullChartAvailable,
    },
  };
}
