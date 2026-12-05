import { TropicalSign, Nakshatra, KundliPlanet } from '../astrology/engine';

/**
 * Shared result shapes for the Vedic marriage-matching engine. Every score
 * here comes from a real, documented traditional methodology (see the
 * per-file comments in gunaMilan.ts/bhavaMilan.ts/grahaMilan.ts/doshas.ts for
 * the exact rule tables and any deliberate simplifications). The AI layer
 * (ai/marriageMatchingSystemPrompt.ts, not part of this module) only writes
 * prose around these numbers - it never produces or adjusts a score.
 */

/** A single profile's inputs, reduced to what this module needs, computed
 * once up front by index.ts so every sub-module works off the same facts. */
export interface MatchChartFacts {
  profileLabel: 'A' | 'B';
  birthTimeKnown: boolean;
  /** True only when birth time AND lat/long are all present - required for
   * ascendant/whole-sign-house-dependent facts (Bhava Milan, house-based
   * Mangal Dosha, Atmakaraka). */
  fullChartAvailable: boolean;
  moonSign: TropicalSign;
  moonSignIndex: number; // 0-11, Aries=0
  moonNakshatra: Nakshatra;
  moonNakshatraIndex: number; // 0-26
  moonNakshatraPada: number;
  /** Sidereal longitudes of Sun/Moon/Mars/Mercury/Jupiter/Venus/Saturn/Rahu/Ketu,
   * computable without lat/long/ascendant (see engine.computePlanetSiderealPositions). */
  planetLongitudes: Record<Exclude<KundliPlanet, 'Lagna'>, number>;
  /** Only present when fullChartAvailable - whole-sign D1 houses (1-12) from
   * the real ascendant, plus the D9 navamsa sign for each planet. */
  houses?: {
    ascendantSignIndex: number;
    placements: Record<KundliPlanet, { signIndex: number; house: number; degreeInSign: number }>;
    navamsaSignIndex: Record<KundliPlanet, number>;
    navamsaAscendantSignIndex: number;
  };
}

export type Unavailable = { available: false; reason: string };
export type Available<T> = { available: true } & T;
export type MaybeAvailable<T> = Available<T> | Unavailable;

export interface KootaResult {
  name: string;
  maxPoints: number;
  obtainedPoints: number;
  basis: string; // factual basis only, e.g. "Profile A: Deva Gana, Profile B: Rakshasa Gana"
}

export interface GunaMilanResult {
  totalMax: 36;
  totalObtained: number;
  kootas: KootaResult[];
}

export interface BhavaCategoryResult {
  name: string;
  maxPoints: number;
  result: MaybeAvailable<{ obtainedPoints: number; basis: string }>;
}

export interface BhavaMilanResult {
  totalMax: 30;
  /** Sum of obtained points across available categories only; see
   * `unavailableMax` for how much of the 30 could not be scored. */
  totalObtained: number;
  unavailableMax: number;
  categories: BhavaCategoryResult[];
}

export interface GrahaCategoryResult {
  name: string;
  maxPoints: number;
  result: MaybeAvailable<{ obtainedPoints: number; basis: string }>;
}

export interface GrahaMilanResult {
  totalMax: 30;
  totalObtained: number;
  unavailableMax: number;
  categories: GrahaCategoryResult[];
}

export interface DoshaResult {
  name: string;
  presence: boolean;
  severity?: 'low' | 'moderate' | 'high';
  perProfile: { profileA: string; profileB: string };
  basis: string;
}

export interface MatchCalculationResult {
  engineVersion: string;
  gunaMilan: GunaMilanResult;
  bhavaMilan: BhavaMilanResult;
  grahaMilan: GrahaMilanResult;
  doshas: DoshaResult[];
  dataQuality: {
    profileABirthTimeKnown: boolean;
    profileBBirthTimeKnown: boolean;
    profileAFullChartAvailable: boolean;
    profileBFullChartAvailable: boolean;
  };
}
