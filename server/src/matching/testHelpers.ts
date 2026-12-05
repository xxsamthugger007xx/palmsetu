import { MatchChartFacts } from './types';
import { TROPICAL_SIGNS, NAKSHATRAS, TropicalSign, KundliPlanet } from '../astrology/engine';

/** Test-only helper for building a synthetic MatchChartFacts without going
 * through real ephemeris computation - lets koota/dosha/category tests pin
 * down exact, hand-verifiable Moon sign/nakshatra/planet inputs. */
export function makeFacts(
  label: 'A' | 'B',
  opts: {
    moonSign: TropicalSign;
    moonNakshatraIndex: number;
    birthTimeKnown?: boolean;
    fullChartAvailable?: boolean;
    planetLongitudes?: Partial<MatchChartFacts['planetLongitudes']>;
    houses?: MatchChartFacts['houses'];
  },
): MatchChartFacts {
  const defaultLongitudes: MatchChartFacts['planetLongitudes'] = {
    Sun: 10, Moon: TROPICAL_SIGNS.indexOf(opts.moonSign) * 30 + 10, Mars: 40, Mercury: 70,
    Jupiter: 100, Venus: 130, Saturn: 160, Rahu: 190, Ketu: 10,
  };
  return {
    profileLabel: label,
    birthTimeKnown: opts.birthTimeKnown ?? true,
    fullChartAvailable: opts.fullChartAvailable ?? false,
    moonSign: opts.moonSign,
    moonSignIndex: TROPICAL_SIGNS.indexOf(opts.moonSign),
    moonNakshatra: NAKSHATRAS[opts.moonNakshatraIndex],
    moonNakshatraIndex: opts.moonNakshatraIndex,
    moonNakshatraPada: 1,
    planetLongitudes: { ...defaultLongitudes, ...opts.planetLongitudes },
    houses: opts.houses,
  };
}

/** Builds a minimal full-chart `houses` block for bhava/graha tests that
 * need real house placements, from an explicit sign-index-per-planet map. */
export function makeHouses(ascendantSignIndex: number, signIndexByPlanet: Record<KundliPlanet, number>): NonNullable<MatchChartFacts['houses']> {
  const placements = {} as NonNullable<MatchChartFacts['houses']>['placements'];
  const navamsaSignIndex = {} as NonNullable<MatchChartFacts['houses']>['navamsaSignIndex'];
  (Object.keys(signIndexByPlanet) as KundliPlanet[]).forEach((planet) => {
    const signIndex = signIndexByPlanet[planet];
    const house = ((signIndex - ascendantSignIndex + 12) % 12) + 1;
    placements[planet] = { signIndex, house, degreeInSign: 10 };
    navamsaSignIndex[planet] = signIndex; // simplified for test purposes
  });
  return { ascendantSignIndex, placements, navamsaSignIndex, navamsaAscendantSignIndex: signIndexByPlanet.Lagna };
}
