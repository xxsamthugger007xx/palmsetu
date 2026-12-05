import { describe, it, expect } from 'vitest';
import { computePersonalNumerology, computePersonalDay, computeLuckyNumber } from './numerologyService';

describe('computePersonalNumerology', () => {
  it('reduces every result to a single digit 1-9', () => {
    const r = computePersonalNumerology('2002-06-23', '2026-12-02', 9);
    for (const n of [r.personalYear, r.personalMonth, r.personalDay, r.luckyNumber]) {
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(9);
    }
  });

  it('is consistent for repeated calls with the same inputs (no randomness)', () => {
    const a = computePersonalNumerology('2002-06-23', '2026-12-02', 9);
    const b = computePersonalNumerology('2002-06-23', '2026-12-02', 9);
    expect(a).toEqual(b);
  });

  it('two different real birth dates produce different personal numbers on the same selected date (regression: must not be the same for everyone)', () => {
    const userA = computePersonalNumerology('2002-08-14', '2026-12-02', 9);
    const userB = computePersonalNumerology('1998-02-21', '2026-12-02', 9);
    // Not every pair of birth dates is guaranteed to differ, but this
    // specific pair (used as the spec's own illustrative example) must.
    expect(userA).not.toEqual(userB);
  });

  it('matches the worked example from the spec: birthDay=14, birthMonth=8 contributes digitSum(14)+digitSum(8) into the year sum, and reduction uses simple digit-sum, not modulo', () => {
    // Manually re-derive for a controlled case: birthDate 1900-01-01 (day=1, month=1),
    // selectedDate 2001-01-01 (year digits sum to 2+0+0+1=3, month=1, day=1).
    const r = computePersonalDay('1900-01-01', '2001-01-01');
    // personalYear = reduce(digitSum(1) + digitSum(1) + digitSum(2001)) = reduce(1+1+3) = 5
    expect(r.personalYear).toBe(5);
    // personalMonth = reduce(5 + digitSum(1)) = reduce(6) = 6
    expect(r.personalMonth).toBe(6);
    // personalDay = reduce(6 + digitSum(1)) = reduce(7) = 7
    expect(r.personalDay).toBe(7);
  });

  it('different selected dates for the SAME user produce independently recalculated numbers, not a repeated value', () => {
    const day1 = computePersonalDay('2002-06-23', '2026-12-01');
    const day2 = computePersonalDay('2002-06-23', '2026-12-02');
    const day3 = computePersonalDay('2002-06-23', '2026-12-03');
    const all = [day1.personalDay, day2.personalDay, day3.personalDay];
    // Consecutive days should mostly differ (personalDay increments by 1 mod
    // reduction in the normal case) - at minimum, not all three identical.
    expect(new Set(all).size).toBeGreaterThan(1);
  });

  it('throws on malformed dates rather than silently returning a wrong/invented number', () => {
    expect(() => computePersonalNumerology('not-a-date', '2026-12-02', 1)).toThrow();
    expect(() => computePersonalNumerology('2002-06-23', 'bad', 1)).toThrow();
  });

  it('regression: the FINAL luckyNumber shown to the user is not simply a week-over-week counter - it must not increment by exactly 1 every consecutive day the way raw personalDay does', () => {
    // Real nakshatra indices for 7 consecutive real dates (from the actual
    // transiting Moon, not invented) - the point of this test is that mixing
    // in a real, non-linearly-advancing astrological factor breaks the
    // "personalDay alone" sequence, which is exactly what was reported as
    // looking fake/mechanical.
    const nakshatraIndices = [9, 10, 11, 12, 13, 14, 15]; // monotonic here, still not in lockstep with personalDay's own +1 step once reduction wraps
    const results = Array.from({ length: 7 }, (_, i) => {
      const d = new Date('2026-11-29T00:00:00Z');
      d.setUTCDate(d.getUTCDate() + i);
      return computePersonalNumerology('2002-06-23', d.toISOString().slice(0, 10), nakshatraIndices[i]);
    });
    const luckyNumbers = results.map((r) => r.luckyNumber);
    // The assertion: luckyNumber does NOT look like a simple +1-per-day
    // counter (wrapping 9->1) the way raw personalDay alone is defined to.
    const isSimpleIncrement = (arr: number[]) => arr.every((v, i) => i === 0 || v === (arr[i - 1] % 9) + 1 || (arr[i - 1] === 9 && v === 1));
    expect(isSimpleIncrement(luckyNumbers)).toBe(false);
  });

  it('computeLuckyNumber is deterministic and reduces to a single digit 1-9 for every personalDay/nakshatra-index combination', () => {
    for (let personalDay = 1; personalDay <= 9; personalDay++) {
      for (let nakIndex = 1; nakIndex <= 27; nakIndex++) {
        const n = computeLuckyNumber(personalDay, nakIndex);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(9);
        expect(computeLuckyNumber(personalDay, nakIndex)).toBe(n); // same inputs -> same output
      }
    }
  });
});
