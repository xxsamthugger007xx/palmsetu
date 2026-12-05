import { describe, it, expect } from 'vitest';
import { computeLuckyColor } from './luckyColorService';
import { computeTransitContext } from './engine';

describe('computeLuckyColor', () => {
  it('two users with different Moon signs get different colours on the SAME calendar date (regression: must not be identical for everyone)', () => {
    const userA = computeLuckyColor('2026-12-02', 'Leo');
    const userB = computeLuckyColor('2026-12-02', 'Taurus');
    expect(userA.name).not.toBe(userB.name);
  });

  it('is consistent for repeated calls with the same inputs (no randomness)', () => {
    const a = computeLuckyColor('2026-12-02', 'Scorpio', 'Pisces');
    const b = computeLuckyColor('2026-12-02', 'Scorpio', 'Pisces');
    expect(a).toEqual(b);
  });

  it('reports personalization level honestly: "moon-sign-only" when no ascendant is given, "full" when it is', () => {
    const noAscendant = computeLuckyColor('2026-12-02', 'Scorpio');
    const withAscendant = computeLuckyColor('2026-12-02', 'Scorpio', 'Pisces');
    expect(noAscendant.personalization).toBe('moon-sign-only');
    expect(withAscendant.personalization).toBe('full');
  });

  it('the Moon sign is weighted more heavily than the shared weekday ruler - same weekday, different Moon sign, different (non-weekday-only) result is possible', () => {
    // Monday (weekday ruler = Moon). A user whose own Moon sign is NOT
    // Cancer should still be able to get a non-Moon colour if their own
    // sign's ruler out-votes the weekday ruler.
    const result = computeLuckyColor('2026-12-07', 'Leo'); // a real Monday; Leo -> Sun rules, 3 votes vs Moon's 2
    expect(result.name).toBe('Mustard'); // Sun's (wearable) colour family, not Moon's Ivory/White/Cream
  });

  it('regression: a user whose Moon sign rules to Mars does NOT get Red on every single date - the old bug made the natal Moon-sign ruler win unconditionally, so date-dependent factors (weekday, real transit) could never override it', () => {
    // Aries and Scorpio are the two Mars-ruled Moon signs - exactly the
    // profile the reported bug ("red repeated across different dates") came
    // from. Sweep a run of real calendar dates with the real transit
    // supplied (as the production call site always does) and confirm the
    // result is not Red on every single one of them.
    const dates = Array.from({ length: 14 }, (_, i) => {
      const d = new Date('2026-12-01T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });
    const colours = dates.map((date) => computeLuckyColor(date, 'Scorpio', null, computeTransitContext(date)).name);
    expect(new Set(colours).size).toBeGreaterThan(1);
  });

  it('regression: a tie between the Moon-sign ruler and the ascendant ruler must not resolve to the SAME planet every single time (the actual reported real-account bug - Moon in Scorpio/Mars, Ascendant in Leo/Sun, Red on nearly every date)', () => {
    // These two rulers (Mars, Sun) share the exact same base weight, so they
    // tie on every date where neither the weekday ruler, the transiting
    // Moon, nor an exaltation reinforces one of them above the other - which
    // is most dates. A fixed tie-break (e.g. "Moon ruler always wins ties")
    // would make this user see Mars/Red on nearly every single date, which
    // is exactly what was reported.
    const dates = Array.from({ length: 28 }, (_, i) => {
      const d = new Date('2026-12-02T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });
    const colours = dates.map((date) => computeLuckyColor(date, 'Scorpio', 'Leo', computeTransitContext(date)).name);
    const counts = new Map<string, number>();
    for (const c of colours) counts.set(c, (counts.get(c) ?? 0) + 1);
    // At least 3 different colours across 28 days, and no single colour
    // dominating more than ~60% of them - both would indicate the tie is
    // still resolving to one fixed favorite rather than a genuinely
    // date-dependent pick.
    expect(counts.size).toBeGreaterThanOrEqual(3);
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(Math.ceil(dates.length * 0.6));
  });

  it('the real transiting Moon sign for the selected date can change the result from one date to another, even for the same user with the same natal chart', () => {
    const dateA = '2026-12-02';
    const dateB = '2026-12-10'; // far enough apart that the transiting Moon has moved to a different sign
    const resultA = computeLuckyColor(dateA, 'Gemini', 'Capricorn', computeTransitContext(dateA));
    const resultB = computeLuckyColor(dateB, 'Gemini', 'Capricorn', computeTransitContext(dateB));
    // Not asserting the colour itself must differ (that's allowed to
    // coincide) - asserting the INPUT that's supposed to vary by date
    // actually does, i.e. this isn't silently ignoring the transit argument.
    expect(resultA.reason).not.toBe(resultB.reason);
  });

  it('at least 5 different real users (different Moon signs/ascendants) on the SAME date are each computed independently - collisions are allowed, a single shared value for everyone is not', () => {
    const localDate = '2026-12-02';
    const transit = computeTransitContext(localDate);
    const users: Array<[import('./engine').TropicalSign, import('./engine').TropicalSign]> = [
      ['Aries', 'Cancer'], ['Taurus', 'Leo'], ['Gemini', 'Virgo'], ['Cancer', 'Libra'], ['Leo', 'Scorpio'],
    ];
    const results = users.map(([moon, asc]) => computeLuckyColor(localDate, moon, asc, transit));
    const distinctReasons = new Set(results.map((r) => r.reason));
    // Every user's own chart was genuinely used (reasons always differ, since
    // they name that user's own Moon/ascendant signs) - the spec is explicit
    // that the final COLOUR is allowed to repeat across users when honestly
    // produced (e.g. a shared date-driven factor outweighing an unreinforced
    // natal one for several of them that day), so that is deliberately not
    // asserted here.
    expect(distinctReasons.size).toBe(users.length);
  });

  it('throws on a malformed date rather than silently returning a wrong/invented colour', () => {
    expect(() => computeLuckyColor('not-a-date', 'Leo')).toThrow();
  });

  it('every returned name/hex pair is non-empty and the reason mentions the real factors used', () => {
    const result = computeLuckyColor('2026-12-02', 'Virgo', 'Gemini');
    expect(result.name.length).toBeGreaterThan(0);
    expect(result.hex).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(result.reason).toContain('Virgo');
    expect(result.reason).toContain('Gemini');
  });

  const WEARABLE_PALETTE = new Set([
    'Navy Blue', 'Royal Blue', 'Sky Blue', 'White', 'Cream', 'Ivory', 'Green', 'Emerald Green', 'Pastel Green',
    'Pink', 'Rose Pink', 'Lavender', 'Purple', 'Yellow', 'Mustard', 'Orange', 'Peach', 'Coral', 'Maroon',
    'Burgundy', 'Grey', 'Silver Grey', 'Brown', 'Beige', 'Black',
  ]);

  it('regression: never recommends plain "Red" or "Gold" as the primary clothing colour - every result is a real, wearable colour from the approved palette', () => {
    // Sweep every Moon sign x every weekday x several transit dates, so this
    // exercises every planet as the winner at least once, not just one lucky
    // combination.
    const moonSigns: import('./engine').TropicalSign[] = [
      'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
    ];
    for (let i = 0; i < 21; i++) {
      const d = new Date('2026-12-01T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + i);
      const localDate = d.toISOString().slice(0, 10);
      const transit = computeTransitContext(localDate);
      for (const moon of moonSigns) {
        const result = computeLuckyColor(localDate, moon, null, transit);
        expect(result.name).not.toBe('Red');
        expect(result.name).not.toBe('Gold');
        expect(WEARABLE_PALETTE.has(result.name)).toBe(true);
        expect(result.category).toBe('wearable_clothing');
      }
    }
  });

  it('on dates where Mars genuinely wins, pickShade varies WHICH Mars shade is used rather than always returning the literal same hex', () => {
    const dates = Array.from({ length: 20 }, (_, i) => {
      const d = new Date('2026-12-02T12:00:00Z');
      d.setUTCDate(d.getUTCDate() + i);
      return d.toISOString().slice(0, 10);
    });
    const marsResults = dates
      .map((date) => computeLuckyColor(date, 'Aries', null, computeTransitContext(date)))
      .filter((r) => ['Coral', 'Maroon', 'Burgundy'].includes(r.name)); // only the dates Mars actually won
    expect(marsResults.length).toBeGreaterThan(1); // Mars should win at least a couple of these 20 days
    expect(new Set(marsResults.map((r) => r.name)).size).toBeGreaterThan(1);
  });
});
