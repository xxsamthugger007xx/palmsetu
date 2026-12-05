import { sunriseSunset, computeChoghadiyaWindows, ChoghadiyaWindow, formatTime, localCalendarDay } from './choghadiya';

/**
 * Daytime "inauspicious period" calculations (Rahu Kaal, Yamaganda Kaal,
 * Gulika Kaal) and Abhijit Muhurat - the real, documented traditional
 * Panchang calculations these are, not invented or AI-generated.
 *
 * All three Kaal periods share the same real method: sunrise-to-sunset is
 * divided into 8 EQUAL segments (same real sunrise/sunset, same 8-segment
 * division choghadiya.ts already uses for Choghadiya), and a fixed,
 * well-documented traditional table assigns one specific segment index
 * (1-8) to each weekday for each named period. These tables are standard
 * across published Panchang references - this file computes the real
 * segment boundaries from real sunrise/sunset; it never guesses a clock
 * time directly.
 *
 * Abhijit Muhurat is the real, different calculation: sunrise-to-sunset
 * divided into 15 EQUAL muhurtas (not 8), and Abhijit is always the 8th
 * muhurta - the window straddling true local solar noon.
 */

const DAY_SEGMENTS = 8;
const MUHURTA_COUNT = 15;
const ABHIJIT_MUHURTA_INDEX = 8; // 1-indexed, the 8th of 15 - straddles solar noon

// Each table: index 0 = Sunday ... 6 = Saturday, value = 1-indexed segment
// number (1-8) of the 8 equal sunrise-to-sunset segments for that weekday.
const RAHU_KAAL_SEGMENT: Record<number, number> = { 0: 8, 1: 2, 2: 7, 3: 5, 4: 6, 5: 4, 6: 3 };
const YAMAGANDA_KAAL_SEGMENT: Record<number, number> = { 0: 5, 1: 4, 2: 3, 3: 2, 4: 1, 5: 7, 6: 6 };
const GULIKA_KAAL_SEGMENT: Record<number, number> = { 0: 7, 1: 6, 2: 5, 3: 4, 4: 3, 5: 2, 6: 1 };

export interface TimeWindow {
  start: Date;
  end: Date;
}

/** Shared 8-segment lookup used by all three Kaal periods below - one
 * sunrise/sunset call, one division, reused three times per request rather
 * than each caller re-deriving its own copy. */
function daySegmentWindow(sunrise: Date, sunset: Date, segment1to8: number): TimeWindow {
  const segmentMs = (sunset.getTime() - sunrise.getTime()) / DAY_SEGMENTS;
  const index0 = segment1to8 - 1;
  return {
    start: new Date(sunrise.getTime() + index0 * segmentMs),
    end: new Date(sunrise.getTime() + (index0 + 1) * segmentMs),
  };
}

function kaalPeriod(table: Record<number, number>, date: Date, lat: number, lon: number): TimeWindow | null {
  const today = sunriseSunset(date, lat, lon);
  if (!today) return null;
  const weekday = today.sunrise.getUTCDay();
  return daySegmentWindow(today.sunrise, today.sunset, table[weekday]);
}

/** Rahu Kaal - traditionally inauspicious for starting new ventures. */
export function computeRahuKaal(date: Date, lat: number, lon: number): TimeWindow | null {
  return kaalPeriod(RAHU_KAAL_SEGMENT, date, lat, lon);
}

/** Yamaganda Kaal - traditionally inauspicious, associated with obstacles. */
export function computeYamagandaKaal(date: Date, lat: number, lon: number): TimeWindow | null {
  return kaalPeriod(YAMAGANDA_KAAL_SEGMENT, date, lat, lon);
}

/** Gulika Kaal - traditionally inauspicious, associated with delays. */
export function computeGulikaKaal(date: Date, lat: number, lon: number): TimeWindow | null {
  return kaalPeriod(GULIKA_KAAL_SEGMENT, date, lat, lon);
}

/**
 * Abhijit Muhurat - the 8th of 15 equal muhurtas between sunrise and
 * sunset, traditionally considered universally auspicious (one of the few
 * periods said to overcome most other inauspicious indications) because it
 * straddles true local solar noon. Returns null on the same conditions as
 * sunriseSunset (e.g. polar latitudes) - never a guessed clock time.
 */
export function computeAbhijitMuhurat(date: Date, lat: number, lon: number): TimeWindow | null {
  const today = sunriseSunset(date, lat, lon);
  if (!today) return null;
  const muhurtaMs = (today.sunset.getTime() - today.sunrise.getTime()) / MUHURTA_COUNT;
  const index0 = ABHIJIT_MUHURTA_INDEX - 1;
  return {
    start: new Date(today.sunrise.getTime() + index0 * muhurtaMs),
    end: new Date(today.sunrise.getTime() + (index0 + 1) * muhurtaMs),
  };
}

/**
 * "Shubh Muhurat" as shown on the homepage is NOT a separate calculation
 * from Choghadiya - it is the real, currently-relevant GOOD-quality
 * Choghadiya window(s) for the day, surfaced as its own card rather than
 * making the user read the full 16-window Choghadiya list to find one.
 * Returns the full list of this day's good-quality windows (both day and
 * night) in chronological order; the caller picks "current"/"next" the
 * same way the Choghadiya card itself does. Returns null when the
 * underlying Choghadiya computation itself returns null (see
 * computeChoghadiyaWindows).
 */
export function computeShubhMuhuratWindows(date: Date, lat: number, lon: number): ChoghadiyaWindow[] | null {
  const windows = computeChoghadiyaWindows(date, lat, lon);
  if (!windows) return null;
  return windows.filter((w) => w.quality === 'good');
}

export type ActivityCategory = 'career' | 'business' | 'finance' | 'relationships' | 'travel' | 'education';

/** Same traditional weekday-ruler table used for the lucky-colour
 * calculation (luckyColorService.ts) - duplicated here deliberately rather
 * than imported, since it's a small fixed reference table (not business
 * logic) and this module should stay independently readable. */
const WEEKDAY_RULER: Record<number, string> = {
  0: 'Sun', 1: 'Moon', 2: 'Mars', 3: 'Mercury', 4: 'Jupiter', 5: 'Venus', 6: 'Saturn',
};

/** Traditional planetary association per activity category - documented
 * classical significations (Mercury: commerce/communication/travel;
 * Jupiter: wealth/wisdom/learning; Venus: relationships/harmony). Used only
 * to rank among ALREADY-good Choghadiya windows, never to invent a window
 * or override the real Choghadiya/Abhijit calculation. */
const ACTIVITY_PLANET: Record<ActivityCategory, string> = {
  career: 'Mercury',
  business: 'Mercury',
  finance: 'Jupiter',
  relationships: 'Venus',
  travel: 'Mercury',
  education: 'Jupiter',
};

export interface PersonalizedBestTime {
  activity: ActivityCategory;
  window: TimeWindow;
  choghadiyaName: ChoghadiyaWindow['name'];
  overlapsAbhijit: boolean;
  weekdayRulerMatchesActivity: boolean;
  /** Short, honest explanation naming which real factors were used. */
  reason: string;
}

function windowsOverlap(a: TimeWindow, b: TimeWindow): boolean {
  return a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime();
}

/**
 * Ranks TODAY's real, already-good-quality Choghadiya windows for a chosen
 * activity category - never invents a new window, never picks a
 * bad/neutral-quality window regardless of activity fit. Scoring (all
 * documented, traditional, deterministic factors):
 *  - Amrit-named windows outrank Shubh/Labh (Amrit is traditionally
 *    considered the single strongest of the three good names).
 *  - A window overlapping Abhijit Muhurat outranks one that doesn't
 *    (Abhijit is traditionally considered auspicious for most activities).
 *  - A window on a weekday whose traditional ruling planet matches the
 *    chosen activity's traditional planetary association outranks one that
 *    doesn't (e.g. a Mercury-ruled Wednesday for "business").
 * Ties are broken by chronological order (the soonest window wins) so the
 * result is always a single concrete, actionable recommendation.
 * Returns null when the underlying Choghadiya data itself isn't available
 * (see computeChoghadiyaWindows) - never a guessed/fabricated window.
 */
export function computePersonalizedBestTime(date: Date, lat: number, lon: number, activity: ActivityCategory): PersonalizedBestTime | null {
  const goodWindows = computeShubhMuhuratWindows(date, lat, lon);
  if (!goodWindows || goodWindows.length === 0) return null;
  const abhijit = computeAbhijitMuhurat(date, lat, lon);
  const weekdayRuler = WEEKDAY_RULER[date.getUTCDay()];
  const activityPlanet = ACTIVITY_PLANET[activity];
  const weekdayRulerMatches = weekdayRuler === activityPlanet;

  const scored = goodWindows.map((w) => {
    const overlapsAbhijit = !!abhijit && windowsOverlap(w, abhijit);
    let score = w.name === 'Amrit' ? 2 : 1;
    if (overlapsAbhijit) score += 1;
    if (weekdayRulerMatches) score += 1;
    return { w, score, overlapsAbhijit };
  });

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.w.start.getTime() - b.w.start.getTime()));
  const best = scored[0];

  const reasonParts = [`${best.w.name} Choghadiya (a traditionally good-quality window)`];
  if (best.overlapsAbhijit) reasonParts.push('overlapping Abhijit Muhurat');
  if (weekdayRulerMatches) reasonParts.push(`on a day ruled by ${weekdayRuler}, traditionally associated with ${activity}`);

  return {
    activity,
    window: { start: best.w.start, end: best.w.end },
    choghadiyaName: best.w.name,
    overlapsAbhijit: best.overlapsAbhijit,
    weekdayRulerMatchesActivity: weekdayRulerMatches,
    reason: `Based on ${reasonParts.join(', ')}.`,
  };
}

/**
 * Compact text block describing TODAY's real Rahu Kaal, Yamaganda Kaal,
 * Gulika Kaal and Abhijit Muhurat windows for this user's real birth
 * location, meant to be dropped straight into the assistant's prompt -
 * exactly the same purpose describeChoghadiyaForPrompt already serves for
 * Choghadiya. Without this, the assistant has no real data to answer a
 * question like "what should I avoid during Rahu Kaal today" and (per its
 * own honesty rules) correctly refuses rather than inventing a time - the
 * fix for that refusal is giving it this real data, not relaxing its
 * honesty rules. Returns null when the underlying sunrise/sunset
 * computation itself returns null (e.g. polar latitudes) - callers must
 * then omit timing claims entirely rather than guess.
 */
export function describePanchangTimingsForPrompt(today: Date, lat: number, lon: number, timezone: string): string | null {
  today = localCalendarDay(today, timezone);
  const rahu = computeRahuKaal(today, lat, lon);
  const yamaganda = computeYamagandaKaal(today, lat, lon);
  const gulika = computeGulikaKaal(today, lat, lon);
  const abhijit = computeAbhijitMuhurat(today, lat, lon);
  if (!rahu || !yamaganda || !gulika || !abhijit) return null;

  const line = (label: string, w: TimeWindow) => `${label}: ${formatTime(w.start, timezone)}-${formatTime(w.end, timezone)}`;
  return (
    `Real traditional Panchang timing windows for this user's location today (computed from actual sunrise/sunset ` +
    `for the correct date, never invented):\n` +
    `${line('Rahu Kaal (inauspicious)', rahu)}\n${line('Yamaganda Kaal (inauspicious)', yamaganda)}\n` +
    `${line('Gulika Kaal (inauspicious)', gulika)}\n${line('Abhijit Muhurat (auspicious)', abhijit)}\n\n` +
    `MANDATORY when the user asks about Rahu Kaal, Yamaganda Kaal, Gulika Kaal, Abhijit Muhurat, or "what to avoid/do ` +
    `today" in a Panchang sense: you MUST use the real times above and never say you lack reference material for ` +
    `these - you have it. State the real window(s) relevant to the question, in the user's own local time, and a ` +
    `brief traditional note (inauspicious periods: avoid starting new ventures; Abhijit: considered auspicious for ` +
    `most activities). Never invent a time outside these real windows, and never apply today's Panchang to a ` +
    `different date.`
  );
}
