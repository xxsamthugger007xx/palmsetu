import { describe, it, expect } from 'vitest';
import { calculateMatch } from './index';
import { computeNatalSummary } from '../astrology/engine';
import { BirthProfile } from '../types/astrology';

function makeProfile(overrides: Partial<BirthProfile>): BirthProfile {
  const birthDate = overrides.birthDate ?? '1990-05-15';
  const birthTime = overrides.birthTime === undefined ? '08:30:00' : overrides.birthTime;
  const timezone = overrides.timezone ?? 'Asia/Kolkata';
  return {
    userId: 'test-user',
    birthDate,
    birthTime,
    birthPlace: 'Mumbai, India',
    birthLatitude: 19.076,
    birthLongitude: 72.8777,
    preferredSystem: 'vedic',
    timezone,
    natal: computeNatalSummary(birthDate, birthTime, timezone),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('calculateMatch (full pipeline)', () => {
  it('returns all four sections with internally consistent maxes, for two profiles with full birth data', () => {
    const profileA = makeProfile({ birthDate: '1990-05-15', birthTime: '08:30:00' });
    const profileB = makeProfile({ birthDate: '1992-11-02', birthTime: '14:15:00' });

    const result = calculateMatch(profileA, profileB);

    expect(result.gunaMilan.kootas.reduce((s, k) => s + k.maxPoints, 0)).toBe(36);
    expect(result.bhavaMilan.categories.reduce((s, c) => s + c.maxPoints, 0)).toBe(30);
    expect(result.grahaMilan.categories.reduce((s, c) => s + c.maxPoints, 0)).toBe(30);
    expect(result.doshas).toHaveLength(4);
    expect(result.dataQuality.profileAFullChartAvailable).toBe(true);
    expect(result.dataQuality.profileBFullChartAvailable).toBe(true);
    // Both profiles have full charts, so every Bhava Milan category should be scored.
    expect(result.bhavaMilan.unavailableMax).toBe(0);
  });

  it('propagates unknown birth time: Bhava Milan categories and Atmakaraka become unavailable, without fabricating a fake time', () => {
    const profileA = makeProfile({ birthDate: '1990-05-15', birthTime: null, birthLatitude: null, birthLongitude: null });
    const profileB = makeProfile({ birthDate: '1992-11-02', birthTime: '14:15:00' });

    const result = calculateMatch(profileA, profileB);

    expect(result.dataQuality.profileABirthTimeKnown).toBe(false);
    expect(result.dataQuality.profileAFullChartAvailable).toBe(false);
    expect(result.bhavaMilan.unavailableMax).toBe(30);
    for (const category of result.bhavaMilan.categories) {
      expect(category.result.available).toBe(false);
    }
    const atmakaraka = result.grahaMilan.categories.find((c) => c.name.startsWith('Atmakaraka'))!;
    expect(atmakaraka.result.available).toBe(false);

    // Guna Milan does not require houses, so it still computes (using the
    // honest midday-approximated Moon position for the unknown-time profile).
    expect(result.gunaMilan.totalObtained).toBeGreaterThanOrEqual(0);
  });
});
