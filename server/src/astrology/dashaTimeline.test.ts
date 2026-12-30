import { describe, it, expect } from 'vitest';
import { computeDashaTimeline, describeDashaTimelineForPrompt } from './dashaTimeline';
import { DASHA_ORDER, DASHA_YEARS } from './engine';

describe('computeDashaTimeline', () => {
  it('computes a current and next period that are adjacent in the real Vimshottari cycle', () => {
    const timeline = computeDashaTimeline('1998-06-15', '14:30', 'Asia/Kolkata', 28.6139, 77.2090, new Date('2026-11-30'));
    expect(timeline).not.toBeNull();
    if (!timeline) return;

    expect(DASHA_ORDER).toContain(timeline.current.lord);
    expect(DASHA_ORDER).toContain(timeline.next.lord);
    const idx = DASHA_ORDER.indexOf(timeline.current.lord);
    expect(timeline.next.lord).toBe(DASHA_ORDER[(idx + 1) % DASHA_ORDER.length]);

    // The next period must start exactly when the current one ends, and run
    // for its own fixed real duration - never an invented or mismatched span.
    expect(timeline.next.startDate).toBe(timeline.current.endDate);
    const spanYears = (new Date(timeline.next.endDate).getTime() - new Date(timeline.next.startDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000);
    expect(spanYears).toBeGreaterThan(DASHA_YEARS[timeline.next.lord] - 1);
    expect(spanYears).toBeLessThan(DASHA_YEARS[timeline.next.lord] + 1);
  });

  it('returns null for impossible/invalid birth data rather than guessing', () => {
    const timeline = computeDashaTimeline('not-a-date', null, null, 0, 0);
    expect(timeline).toBeNull();
  });

  it('describeDashaTimelineForPrompt produces real, non-empty, specific text including both lords', () => {
    const timeline = computeDashaTimeline('1990-01-01', '08:00', 'Asia/Kolkata', 19.0760, 72.8777, new Date('2026-11-30'));
    expect(timeline).not.toBeNull();
    if (!timeline) return;
    const text = describeDashaTimelineForPrompt(timeline);
    expect(text).toContain(timeline.current.lord);
    expect(text).toContain(timeline.next.lord);
    expect(text.toLowerCase()).toContain('critical error');
  });

  describe('antardasha (sub-period) breakdown - regression: every question getting the identical date', () => {
    it('computes a currentAntardasha that genuinely contains asOf, with its own real shorter span', () => {
      const asOf = new Date('2022-01-01');
      const timeline = computeDashaTimeline('2002-06-23', '10:00:00', 'Asia/Kolkata', 28.7041, 77.1025, asOf);
      expect(timeline).not.toBeNull();
      if (!timeline) return;

      const start = new Date(timeline.currentAntardasha.startDate).getTime();
      const end = new Date(timeline.currentAntardasha.endDate).getTime();
      expect(asOf.getTime()).toBeGreaterThanOrEqual(start);
      expect(asOf.getTime()).toBeLessThan(end);
      // An antardasha's real span is always shorter than its parent mahadasha's full span.
      const mahadashaMs = new Date(timeline.current.endDate).getTime() - new Date(timeline.current.startDate).getTime();
      expect(end - start).toBeLessThan(mahadashaMs);
    });

    it('produces multiple DIFFERENT upcoming antardasha dates when asOf is early in the mahadasha', () => {
      const timeline = computeDashaTimeline('2002-06-23', '10:00:00', 'Asia/Kolkata', 28.7041, 77.1025, new Date('2022-01-01'));
      expect(timeline).not.toBeNull();
      if (!timeline) return;
      expect(timeline.upcomingAntardashas.length).toBeGreaterThan(0);
      const endDates = new Set(timeline.upcomingAntardashas.map((p) => p.endDate));
      // Real distinct dates, not the same value repeated - this is the actual
      // fix for "every different question gets August 2027" reported by a user.
      expect(endDates.size).toBe(timeline.upcomingAntardashas.length);
      for (const p of timeline.upcomingAntardashas) {
        expect(p.endDate).not.toBe(timeline.current.endDate);
      }
    });

    it('describeDashaTimelineForPrompt never leaves a double "Traditionally , traditionally" artifact for any lord', () => {
      for (const lord of DASHA_ORDER) {
        const timeline = computeDashaTimeline('2002-06-23', '10:00:00', 'Asia/Kolkata', 28.7041, 77.1025, new Date('2022-01-01'));
        if (!timeline) continue;
        timeline.currentAntardasha.lord = lord;
        const text = describeDashaTimelineForPrompt(timeline);
        expect(text).not.toMatch(/Traditionally\s*,/);
        expect(text).not.toMatch(/\d+-year period.*Traditionally/);
      }
    });
  });

  describe('regression: a window already underway must be labeled CURRENTLY ACTIVE, never presented as upcoming', () => {
    it('reproduces the reported bug scenario exactly: Dec 2, 2026 falling inside an Oct-Dec 2026 pratyantardasha', () => {
      const asOf = new Date('2026-12-02');
      const timeline = computeDashaTimeline('2002-06-23', '10:00:00', 'Asia/Kolkata', 28.7041, 77.1025, asOf);
      expect(timeline).not.toBeNull();
      if (!timeline) return;

      // The exact real-world condition that caused the bug: asOf genuinely
      // falls inside the current pratyantardasha's span.
      const start = new Date(timeline.currentPratyantardasha.startDate).getTime();
      const end = new Date(timeline.currentPratyantardasha.endDate).getTime();
      expect(asOf.getTime()).toBeGreaterThanOrEqual(start);
      expect(asOf.getTime()).toBeLessThan(end);

      const text = describeDashaTimelineForPrompt(timeline);
      expect(text).toContain('CURRENT_DATE: December 2, 2026');
      // The active window must be explicitly labeled, right next to its own
      // name - not left for the model to infer from bare dates.
      expect(text).toMatch(new RegExp(`${timeline.currentPratyantardasha.lord} - CURRENTLY ACTIVE`));
      // Every future-dated entry must carry an explicit FUTURE label too.
      for (const p of [...timeline.upcomingAntardashas, ...timeline.upcomingPratyantardashas]) {
        expect(text).toContain(`${p.lord} `); // sanity: the lord is actually listed
      }
      expect(text).toContain('FUTURE, has not started yet');
      expect(text).toContain('must NEVER be presented as if it has not started');
      expect(text).toContain('do not mention when it started');
    });

    it('every upcomingPratyantardasha/upcomingAntardasha genuinely starts after asOf (never past, never currently active)', () => {
      const asOf = new Date('2026-12-02');
      const timeline = computeDashaTimeline('2002-06-23', '10:00:00', 'Asia/Kolkata', 28.7041, 77.1025, asOf);
      expect(timeline).not.toBeNull();
      if (!timeline) return;
      for (const p of [...timeline.upcomingAntardashas, ...timeline.upcomingPratyantardashas]) {
        expect(new Date(p.startDate).getTime()).toBeGreaterThanOrEqual(asOf.getTime());
      }
    });

    it('instructs the model not to restate the same date as a separate standalone beat', () => {
      const timeline = computeDashaTimeline('2002-06-23', '10:00:00', 'Asia/Kolkata', 28.7041, 77.1025, new Date('2026-12-02'));
      expect(timeline).not.toBeNull();
      if (!timeline) return;
      const text = describeDashaTimelineForPrompt(timeline);
      expect(text).toContain('State each real date/window only ONCE in your answer');
    });
  });
});
