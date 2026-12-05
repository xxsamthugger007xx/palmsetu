import { describe, it, expect } from 'vitest';
import { calculateBhavaMilan } from './bhavaMilan';
import { makeFacts, makeHouses } from './testHelpers';
import { KundliPlanet } from '../astrology/engine';

const ALL_SIGN_ZERO: Record<KundliPlanet, number> = {
  Lagna: 0, Sun: 0, Moon: 0, Mars: 0, Mercury: 0, Jupiter: 0, Venus: 0, Saturn: 0, Rahu: 0, Ketu: 0,
};

describe('Bhava Milan', () => {
  it('category maxPoints sum to exactly 30', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, fullChartAvailable: true, houses: makeHouses(0, ALL_SIGN_ZERO) });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, fullChartAvailable: true, houses: makeHouses(1, ALL_SIGN_ZERO) });
    const result = calculateBhavaMilan(a, b);
    expect(result.categories.reduce((s, c) => s + c.maxPoints, 0)).toBe(30);
  });

  it('marks every category unavailable when birth time/location is missing for a profile (no fabricated ascendant)', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, fullChartAvailable: false });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, fullChartAvailable: true, houses: makeHouses(1, ALL_SIGN_ZERO) });
    const result = calculateBhavaMilan(a, b);
    for (const category of result.categories) {
      expect(category.result.available).toBe(false);
      if (!category.result.available) {
        expect(category.result.reason).toContain('Profile A');
      }
    }
    expect(result.unavailableMax).toBe(30);
    expect(result.totalObtained).toBe(0);
  });

  it('computes real category scores from house placements when both charts have a full chart', () => {
    const signsA: Record<KundliPlanet, number> = { ...ALL_SIGN_ZERO, Lagna: 0, Jupiter: 6, Venus: 6 }; // Jupiter+Venus in 7th house (sign dist 6 from Lagna 0)
    const signsB: Record<KundliPlanet, number> = { ...ALL_SIGN_ZERO, Lagna: 0 };
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, fullChartAvailable: true, houses: makeHouses(0, signsA) });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, fullChartAvailable: true, houses: makeHouses(0, signsB) });
    const result = calculateBhavaMilan(a, b);
    const seventh = result.categories.find((c) => c.name.startsWith('7th House'))!;
    expect(seventh.result.available).toBe(true);
    if (seventh.result.available) {
      // Profile A: Jupiter+Venus benefics in 7th, no malefic -> 3; Profile B: empty 7th, no malefic -> 1.
      expect(seventh.result.obtainedPoints).toBe(4);
    }
  });
});
