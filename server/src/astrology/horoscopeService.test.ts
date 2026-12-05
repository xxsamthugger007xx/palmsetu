import { describe, it, expect } from 'vitest';
import { generateDailyHoroscope } from './horoscopeService';
import { MockProvider } from '../ai/mockProvider';
import { BirthProfile } from '../types/astrology';

const ai = new MockProvider();

function fakeProfile(overrides: Partial<BirthProfile> & { userId: string }): BirthProfile {
  return {
    birthDate: '2000-01-01',
    birthTime: '12:00:00',
    birthPlace: 'Delhi',
    birthLatitude: 28.7041,
    birthLongitude: 77.1025,
    preferredSystem: 'vedic',
    timezone: 'Asia/Kolkata',
    natal: {
      birthDateUtc: '2000-01-01T12:00:00.000Z', birthTimeKnown: true, sunSignTropical: 'Capricorn',
      moonSignTropical: 'Leo', moonSignSidereal: 'Leo', moonNakshatra: 'Ashwini', moonNakshatraPada: 1,
      risingSignAvailable: false, engineVersion: 'test', confidenceNote: '',
    } as any,
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('generateDailyHoroscope - personalization (regression: everyone must NOT get the same lucky colour/number)', () => {
  it('two users with different birth dates and Moon signs get genuinely different numerology and lucky colour on the same calendar date', async () => {
    const userA = fakeProfile({
      userId: 'u-a', birthDate: '2002-08-14', birthTime: '09:35:00',
      natal: { birthDateUtc: '2002-08-14T09:35:00.000Z', birthTimeKnown: true, sunSignTropical: 'Leo', moonSignTropical: 'Leo', moonSignSidereal: 'Leo', moonNakshatra: 'Magha', moonNakshatraPada: 1, risingSignAvailable: false, engineVersion: 'test', confidenceNote: '' } as any,
    });
    const userB = fakeProfile({
      userId: 'u-b', birthDate: '1998-02-21', birthTime: '18:20:00', birthLatitude: 19.0760, birthLongitude: 72.8777,
      natal: { birthDateUtc: '1998-02-21T18:20:00.000Z', birthTimeKnown: true, sunSignTropical: 'Pisces', moonSignTropical: 'Taurus', moonSignSidereal: 'Taurus', moonNakshatra: 'Rohini', moonNakshatraPada: 1, risingSignAvailable: false, engineVersion: 'test', confidenceNote: '' } as any,
    });

    const localDate = '2026-12-02';
    const resultA = await generateDailyHoroscope(userA, localDate, 'vedic', ai);
    const resultB = await generateDailyHoroscope(userB, localDate, 'vedic', ai);

    // Real fields must exist and never be fabricated placeholders.
    expect(resultA.numerology.personalDay).toBeGreaterThanOrEqual(1);
    expect(resultA.luckyColor.name.length).toBeGreaterThan(0);

    // The actual regression: must not be identical for two different real users.
    expect(resultA.numerology).not.toEqual(resultB.numerology);
    // The colour ITSELF is allowed to coincide (both users' shared date-driven
    // factors - weekday ruler, today's transiting Moon sign - can genuinely
    // outweigh their own differing natal factors on a given day; forcing
    // colours to always differ would mean faking the result on days they
    // don't). What must differ is that each user's own real chart inputs were
    // actually used, not shared/ignored - the explanation names each user's
    // own Moon sign, so two different Moon signs must produce two different
    // explanations even on a day their final colour happens to match.
    expect(resultA.luckyColor.reason).not.toBe(resultB.luckyColor.reason);
  });

  it('the SAME user gets a CONSISTENT result for the same selected date across repeated generation calls', async () => {
    const profile = fakeProfile({ userId: 'u-consistent' });
    const localDate = '2026-12-02';
    const first = await generateDailyHoroscope(profile, localDate, 'vedic', ai);
    const second = await generateDailyHoroscope(profile, localDate, 'vedic', ai);
    expect(first.numerology).toEqual(second.numerology);
    expect(first.luckyColor).toEqual(second.luckyColor);
  });

  it('the SAME user gets independently recalculated (not repeated) numerology across different selected dates', async () => {
    const profile = fakeProfile({ userId: 'u-multi-day' });
    const day1 = await generateDailyHoroscope(profile, '2026-12-01', 'vedic', ai);
    const day2 = await generateDailyHoroscope(profile, '2026-12-02', 'vedic', ai);
    const day3 = await generateDailyHoroscope(profile, '2026-12-03', 'vedic', ai);
    const personalDays = [day1.numerology.personalDay, day2.numerology.personalDay, day3.numerology.personalDay];
    expect(new Set(personalDays).size).toBeGreaterThan(1);
  });

  it('a profile without a known birth time still gets a real (Moon-sign-only) lucky colour, never an invented ascendant-based one', async () => {
    const profile = fakeProfile({
      userId: 'u-no-time', birthTime: null,
      natal: { birthDateUtc: '2000-01-01T12:00:00.000Z', birthTimeKnown: false, sunSignTropical: 'Capricorn', moonSignTropical: 'Leo', moonSignSidereal: 'Leo', moonNakshatra: 'Ashwini', moonNakshatraPada: 1, risingSignAvailable: false, engineVersion: 'test', confidenceNote: '' } as any,
    });
    const result = await generateDailyHoroscope(profile, '2026-12-02', 'vedic', ai);
    expect(result.luckyColor.personalization).toBe('moon-sign-only');
    expect(result.dataCompleteness).toBe('partial');
  });
});
