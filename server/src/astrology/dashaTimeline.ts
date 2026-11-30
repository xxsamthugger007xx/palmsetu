import { computeKundli, birthInstantUtc, DASHA_ORDER, DASHA_YEARS, KundliPlanet } from './engine';
import { VEDIC_DASHA_ENTRIES } from './knowledgeBase/vedicDashas';

export interface DashaTimelineEntry {
  lord: KundliPlanet;
  startDate: string; // ISO
  endDate: string; // ISO
}

export interface DashaTimeline {
  current: DashaTimelineEntry;
  /** The next mahadasha after the current one ends - derived from the fixed
   * Vimshottari DASHA_ORDER/DASHA_YEARS cycle (never invented), so a
   * question like "when will things change" can be answered with the real
   * date the current period ends and which real period follows. */
  next: DashaTimelineEntry;
}

function monthYear(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch {
    return iso.slice(0, 7);
  }
}

function meaningFor(lord: KundliPlanet): string {
  const entry = VEDIC_DASHA_ENTRIES.find((e) => e.name.toLowerCase().startsWith(lord.toLowerCase()));
  return entry?.summary ?? '';
}

/**
 * Computes the user's real current Vimshottari mahadasha and the real next
 * one after it, from their actual stored birth data - never invented. Returns
 * null when the birth data isn't enough to compute a chart (missing time/
 * location), so callers must omit timeline claims entirely rather than guess.
 */
export function computeDashaTimeline(
  birthDate: string, birthTime: string | null, timezone: string | null,
  latitude: number, longitude: number, asOf: Date = new Date(),
): DashaTimeline | null {
  try {
    const date = birthInstantUtc(birthDate, birthTime, timezone);
    const chart = computeKundli({ date, latitude, longitude }, asOf);
    const current = chart.currentDasha;
    const idx = DASHA_ORDER.indexOf(current.lord);
    const nextLord = DASHA_ORDER[(idx + 1) % DASHA_ORDER.length];
    const nextStart = new Date(current.endDate);
    const nextEnd = new Date(nextStart);
    nextEnd.setUTCFullYear(nextEnd.getUTCFullYear() + DASHA_YEARS[nextLord]);
    return {
      current: { lord: current.lord, startDate: current.startDate, endDate: current.endDate },
      next: { lord: nextLord, startDate: nextStart.toISOString(), endDate: nextEnd.toISOString() },
    };
  } catch {
    return null;
  }
}

/**
 * Compact text block describing the user's real dasha timeline, meant to be
 * dropped straight into an assistant prompt so questions like "when will
 * things turn around" or "when will I find success" get a specific, grounded
 * answer (the real month/year the current period ends and what traditionally
 * follows) instead of an invented date or a vague non-answer.
 */
export function describeDashaTimelineForPrompt(timeline: DashaTimeline): string {
  return (
    `Real Vimshottari dasha (planetary period) timeline computed from this user's actual birth chart (never invented):\n` +
    `Current period: ${timeline.current.lord} mahadasha, running until ${monthYear(timeline.current.endDate)}. ` +
    `${meaningFor(timeline.current.lord)}\n` +
    `Next period: ${timeline.next.lord} mahadasha begins ${monthYear(timeline.next.startDate)}, ` +
    `running about ${DASHA_YEARS[timeline.next.lord]} years. ${meaningFor(timeline.next.lord)}\n` +
    `MANDATORY when the user asks something like "when will I succeed/find love/get married/things improve" or similar ` +
    `forward-looking questions: reference this REAL timeline specifically - name the current period, the real month/year ` +
    `it ends, and what the next real period traditionally favors - framed as a traditional astrological tendency for that ` +
    `period, never as a guaranteed fact. Do not invent any other date, period name, or planetary period beyond what is ` +
    `literally given above.`
  );
}
