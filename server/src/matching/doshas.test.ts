import { describe, it, expect } from 'vitest';
import { mangalDosha, nadiDosha, bhakootDosha, mrityuShadashtakDosha, calculateDoshas } from './doshas';
import { makeFacts } from './testHelpers';

describe('Nadi Dosha', () => {
  it('flags presence when both profiles share the same Nadi', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 }); // Adi
    const b = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 0 }); // Adi
    expect(nadiDosha(a, b).presence).toBe(true);
  });

  it('does not flag when Nadis differ', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 }); // Adi
    const b = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 1 }); // Madhya
    expect(nadiDosha(a, b).presence).toBe(false);
  });
});

describe('Bhakoot Dosha / Mrityu Shadashtak Dosha', () => {
  it('flags Bhakoot Dosha for an inauspicious Moon-sign distance', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const b = makeFacts('B', { moonSign: 'Virgo', moonNakshatraIndex: 1 }); // distance 6
    expect(bhakootDosha(a, b).presence).toBe(true);
  });

  it('Mrityu Shadashtak Dosha flags specifically the 6th/8th distance case', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const b = makeFacts('B', { moonSign: 'Virgo', moonNakshatraIndex: 1 }); // distance 6
    expect(mrityuShadashtakDosha(a, b).presence).toBe(true);

    const c = makeFacts('B', { moonSign: 'Gemini', moonNakshatraIndex: 1 }); // distance 3 - not 6/8
    expect(mrityuShadashtakDosha(a, c).presence).toBe(false);
  });
});

describe('Mangal Dosha', () => {
  it('detects a known Mangal Dosha placement (Mars in a dosha house from the Moon, non-cancelling sign)', () => {
    // Moon in Aries (sign index 0), Mars in Libra (sign index 6) -> house 7 from Moon, a dosha house.
    // Libra is not one of Mars' own/exaltation signs, so it is not cancelled.
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, fullChartAvailable: false, planetLongitudes: { Mars: 6 * 30 + 10 } });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, fullChartAvailable: false, planetLongitudes: { Mars: 200 } }); // Sagittarius, house far from dosha
    const result = mangalDosha(a, b);
    expect(result.perProfile.profileA).toContain('Mangal Dosha present');
  });

  it('does not flag a non-Mangal-Dosha placement', () => {
    // Moon in Aries (0), Mars in Gemini (sign index 2) -> house 3 from Moon, not a dosha house.
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, fullChartAvailable: false, planetLongitudes: { Mars: 2 * 30 + 10 } });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, fullChartAvailable: false, planetLongitudes: { Mars: 200 } });
    const result = mangalDosha(a, b);
    expect(result.perProfile.profileA).toContain('not a Mangal Dosha house');
  });

  it('cancels when Mars sits in its own/exaltation sign even in a dosha house', () => {
    // Moon in Aries (0), Mars in Scorpio (sign index 7, Mars' own sign) -> house 8 from Moon (dosha house) but cancelled.
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, fullChartAvailable: false, planetLongitudes: { Mars: 7 * 30 + 10 } });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, fullChartAvailable: false, planetLongitudes: { Mars: 200 } });
    const result = mangalDosha(a, b);
    expect(result.perProfile.profileA).toContain('cancelled');
  });

  it('calculateDoshas returns exactly the four documented checks', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3 });
    const names = calculateDoshas(a, b).map((d) => d.name);
    expect(names).toEqual(['Mangal Dosha', 'Nadi Dosha', 'Bhakoot Dosha', 'Mrityu Shadashtak Dosha']);
  });
});
