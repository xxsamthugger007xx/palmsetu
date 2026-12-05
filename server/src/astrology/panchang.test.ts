import { describe, it, expect } from 'vitest';
import {
  computeRahuKaal, computeYamagandaKaal, computeGulikaKaal, computeAbhijitMuhurat,
  computeShubhMuhuratWindows, computePersonalizedBestTime, ActivityCategory, describePanchangTimingsForPrompt,
} from './panchang';
import { sunriseSunset } from './choghadiya';

const MUMBAI = { lat: 19.076, lon: 72.8777 };
const DELHI = { lat: 28.7041, lon: 77.1025 };

describe('Rahu/Yamaganda/Gulika Kaal', () => {
  it('each falls within real sunrise-sunset for the day, never outside it', () => {
    const date = new Date('2026-12-02T00:00:00Z'); // a Wednesday
    const { sunrise, sunset } = sunriseSunset(date, MUMBAI.lat, MUMBAI.lon)!;
    for (const compute of [computeRahuKaal, computeYamagandaKaal, computeGulikaKaal]) {
      const period = compute(date, MUMBAI.lat, MUMBAI.lon)!;
      expect(period.start.getTime()).toBeGreaterThanOrEqual(sunrise.getTime());
      expect(period.end.getTime()).toBeLessThanOrEqual(sunset.getTime());
      expect(period.end.getTime()).toBeGreaterThan(period.start.getTime());
    }
  });

  it('is consistent for repeated calls with the same inputs (no randomness)', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const a = computeRahuKaal(date, MUMBAI.lat, MUMBAI.lon);
    const b = computeRahuKaal(date, MUMBAI.lat, MUMBAI.lon);
    expect(a).toEqual(b);
  });

  it('gives a genuinely different window on different weekdays (weekday-specific, not a fixed clock time)', () => {
    const wednesday = new Date('2026-12-02T00:00:00Z');
    const thursday = new Date('2026-12-03T00:00:00Z');
    const rahuWed = computeRahuKaal(wednesday, MUMBAI.lat, MUMBAI.lon)!;
    const rahuThu = computeRahuKaal(thursday, MUMBAI.lat, MUMBAI.lon)!;
    // Different weekday -> different segment of the day (5th vs 6th of 8) -> different start time.
    expect(rahuWed.start.getUTCHours() === rahuThu.start.getUTCHours() && rahuWed.start.getUTCMinutes() === rahuThu.start.getUTCMinutes()).toBe(false);
  });

  it('the three Kaal periods are distinct from each other on a given day (different weekday-table segments)', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const rahu = computeRahuKaal(date, MUMBAI.lat, MUMBAI.lon)!;
    const yama = computeYamagandaKaal(date, MUMBAI.lat, MUMBAI.lon)!;
    const gulika = computeGulikaKaal(date, MUMBAI.lat, MUMBAI.lon)!;
    const starts = [rahu.start.getTime(), yama.start.getTime(), gulika.start.getTime()];
    expect(new Set(starts).size).toBe(3);
  });

  it('a different real location (different real sunrise/sunset) shifts the window - never a hardcoded clock time', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const mumbai = computeRahuKaal(date, MUMBAI.lat, MUMBAI.lon)!;
    const delhi = computeRahuKaal(date, DELHI.lat, DELHI.lon)!;
    expect(mumbai.start.getTime()).not.toBe(delhi.start.getTime());
  });
});

describe('Abhijit Muhurat', () => {
  it('straddles true local solar noon (the midpoint of sunrise-to-sunset)', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const { sunrise, sunset } = sunriseSunset(date, MUMBAI.lat, MUMBAI.lon)!;
    const solarNoon = (sunrise.getTime() + sunset.getTime()) / 2;
    const abhijit = computeAbhijitMuhurat(date, MUMBAI.lat, MUMBAI.lon)!;
    expect(abhijit.start.getTime()).toBeLessThanOrEqual(solarNoon);
    expect(abhijit.end.getTime()).toBeGreaterThanOrEqual(solarNoon);
  });

  it('is exactly 1/15th of the real day length (sunrise to sunset)', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const { sunrise, sunset } = sunriseSunset(date, MUMBAI.lat, MUMBAI.lon)!;
    const dayLengthMs = sunset.getTime() - sunrise.getTime();
    const abhijit = computeAbhijitMuhurat(date, MUMBAI.lat, MUMBAI.lon)!;
    const abhijitMs = abhijit.end.getTime() - abhijit.start.getTime();
    expect(Math.abs(abhijitMs - dayLengthMs / 15)).toBeLessThan(1000); // within 1s of rounding
  });
});

describe('computeShubhMuhuratWindows', () => {
  it('only returns good-quality Choghadiya windows, never neutral/bad', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const windows = computeShubhMuhuratWindows(date, MUMBAI.lat, MUMBAI.lon)!;
    expect(windows.length).toBeGreaterThan(0);
    for (const w of windows) expect(w.quality).toBe('good');
  });
});

describe('computePersonalizedBestTime', () => {
  const activities: ActivityCategory[] = ['career', 'business', 'finance', 'relationships', 'travel', 'education'];

  it('always returns one of the real good-quality Choghadiya windows for every activity category, never a fabricated time', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const goodWindows = computeShubhMuhuratWindows(date, MUMBAI.lat, MUMBAI.lon)!;
    for (const activity of activities) {
      const best = computePersonalizedBestTime(date, MUMBAI.lat, MUMBAI.lon, activity)!;
      expect(best).not.toBeNull();
      const matchesARealWindow = goodWindows.some((w) => w.start.getTime() === best.window.start.getTime() && w.end.getTime() === best.window.end.getTime());
      expect(matchesARealWindow).toBe(true);
    }
  });

  it('is consistent for repeated calls with the same inputs (no randomness)', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const a = computePersonalizedBestTime(date, MUMBAI.lat, MUMBAI.lon, 'career');
    const b = computePersonalizedBestTime(date, MUMBAI.lat, MUMBAI.lon, 'career');
    expect(a).toEqual(b);
  });

  it('different activity categories on the same date can genuinely rank differently (activity actually affects the ranking, not ignored)', () => {
    const date = new Date('2026-12-02T00:00:00Z'); // Wednesday -> Mercury-ruled, matches career/business/travel
    const career = computePersonalizedBestTime(date, MUMBAI.lat, MUMBAI.lon, 'career')!;
    const relationships = computePersonalizedBestTime(date, MUMBAI.lat, MUMBAI.lon, 'relationships')!;
    expect(career.weekdayRulerMatchesActivity).toBe(true); // Wednesday = Mercury = career's own planet
    expect(relationships.weekdayRulerMatchesActivity).toBe(false); // relationships = Venus, not Mercury
  });

  it('reports whether the chosen window overlaps Abhijit Muhurat honestly, matching the real computed Abhijit window', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const abhijit = computeAbhijitMuhurat(date, MUMBAI.lat, MUMBAI.lon)!;
    const best = computePersonalizedBestTime(date, MUMBAI.lat, MUMBAI.lon, 'finance')!;
    const actuallyOverlaps = best.window.start.getTime() < abhijit.end.getTime() && abhijit.start.getTime() < best.window.end.getTime();
    expect(best.overlapsAbhijit).toBe(actuallyOverlaps);
  });
});

describe('describePanchangTimingsForPrompt (regression: the assistant must have real data to answer Rahu Kaal/Abhijit questions instead of refusing)', () => {
  it('includes the real computed Rahu Kaal, Yamaganda Kaal, Gulika Kaal and Abhijit Muhurat times, not a placeholder', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const text = describePanchangTimingsForPrompt(date, MUMBAI.lat, MUMBAI.lon, 'Asia/Kolkata')!;
    const rahu = computeRahuKaal(date, MUMBAI.lat, MUMBAI.lon)!;
    const yamaganda = computeYamagandaKaal(date, MUMBAI.lat, MUMBAI.lon)!;
    const gulika = computeGulikaKaal(date, MUMBAI.lat, MUMBAI.lon)!;
    const abhijit = computeAbhijitMuhurat(date, MUMBAI.lat, MUMBAI.lon)!;

    expect(text).toContain('Rahu Kaal');
    expect(text).toContain('Yamaganda Kaal');
    expect(text).toContain('Gulika Kaal');
    expect(text).toContain('Abhijit Muhurat');
    // The actual real computed times (formatted) must appear verbatim -
    // this is the concrete proof the model is given real data, not a
    // generic template the test could pass without checking anything.
    for (const w of [rahu, yamaganda, gulika, abhijit]) {
      const hour = w.start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
      expect(text).toContain(hour);
    }
  });

  it('includes an explicit MANDATORY instruction that the model must use this data rather than claim it lacks reference material', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const text = describePanchangTimingsForPrompt(date, MUMBAI.lat, MUMBAI.lon, 'Asia/Kolkata')!;
    expect(text.toUpperCase()).toContain('MANDATORY');
    expect(text).toContain('never say you lack reference material');
  });

  it('is consistent for repeated calls with the same inputs (no randomness)', () => {
    const date = new Date('2026-12-02T00:00:00Z');
    const a = describePanchangTimingsForPrompt(date, MUMBAI.lat, MUMBAI.lon, 'Asia/Kolkata');
    const b = describePanchangTimingsForPrompt(date, MUMBAI.lat, MUMBAI.lon, 'Asia/Kolkata');
    expect(a).toBe(b);
  });
});
