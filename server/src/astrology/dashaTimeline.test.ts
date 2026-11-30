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
    expect(text.toLowerCase()).toContain('mandatory');
  });
});
