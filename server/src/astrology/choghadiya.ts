import * as Astronomy from 'astronomy-engine';

/**
 * Traditional Vedic Choghadiya: each day (sunrise-to-sunset) and each night
 * (sunset-to-next-sunrise) is divided into 8 equal windows, each carrying a
 * named, fixed-quality label. The sequence for a given day/night is
 * determined purely by the weekday - a well-documented, deterministic
 * traditional table, not an AI guess - so the same real sunrise/sunset times
 * for a real location always produce the same windows. This is the data
 * source for "is now a good time for X" assistant answers: a computed real
 * traditional reference, never invented by the model itself.
 */
export type ChoghadiyaName = 'Udveg' | 'Char' | 'Labh' | 'Amrit' | 'Kaal' | 'Shubh' | 'Rog';
export type ChoghadiyaQuality = 'good' | 'neutral' | 'bad';

export interface ChoghadiyaWindow {
  name: ChoghadiyaName;
  quality: ChoghadiyaQuality;
  start: Date;
  end: Date;
}

const QUALITY: Record<ChoghadiyaName, ChoghadiyaQuality> = {
  Amrit: 'good',
  Shubh: 'good',
  Labh: 'good',
  Char: 'neutral',
  Udveg: 'bad',
  Rog: 'bad',
  Kaal: 'bad',
};

// Index 0 = Sunday ... 6 = Saturday, each a sequence of 8 names.
const DAY_SEQUENCES: ChoghadiyaName[][] = [
  ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg'], // Sunday
  ['Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Char', 'Labh', 'Amrit'], // Monday
  ['Rog', 'Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'], // Tuesday
  ['Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Char', 'Labh'], // Wednesday
  ['Shubh', 'Rog', 'Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh'], // Thursday
  ['Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Char'], // Friday
  ['Kaal', 'Shubh', 'Rog', 'Udveg', 'Char', 'Labh', 'Amrit', 'Kaal'], // Saturday
];

const NIGHT_SEQUENCES: ChoghadiyaName[][] = [
  ['Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh'], // Sunday night
  ['Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit', 'Char'], // Monday night
  ['Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit', 'Char', 'Rog', 'Kaal'], // Tuesday night
  ['Udveg', 'Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg'], // Wednesday night
  ['Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit'], // Thursday night
  ['Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit', 'Char', 'Rog'], // Friday night
  ['Labh', 'Udveg', 'Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh'], // Saturday night
];

/**
 * The calendar date it is for the user, as the "date" these functions expect (they read its UTC date). Passing a bare
 * `new Date()` gives yesterday's schedule between midnight and 05:30 in India.
 */
export function localCalendarDay(moment: Date, timezone: string): Date {
  try {
    const day = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timezone }).format(moment);
    return new Date(`${day}T12:00:00Z`);
  } catch {
    return moment; // unknown zone
  }
}

/** Real sunrise/sunset for a date and location via astronomy-engine. Returns
 * null if a rise/set genuinely can't be found within the search window
 * (e.g. polar latitudes) rather than guessing - callers must handle that.
 * Exported so other Panchang calculations (Rahu/Yamaganda/Gulika Kaal,
 * Abhijit Muhurat - see panchang.ts) reuse this exact same real
 * sunrise/sunset computation instead of each re-deriving their own. */
export function sunriseSunset(date: Date, lat: number, lon: number): { sunrise: Date; sunset: Date } | null {
  const observer = new Astronomy.Observer(lat, lon, 0);
  const dayStart = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const sunrise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, 1, dayStart, 2);
  const sunset = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, dayStart, 2);
  if (!sunrise || !sunset) return null;
  return { sunrise: sunrise.date, sunset: sunset.date };
}

/**
 * Computes today's 16 Choghadiya windows (8 day + 8 night) for a real
 * latitude/longitude. `date` should be the user's "today" (any time on that
 * calendar day is fine - only the date part is used). Returns null when
 * sunrise/sunset can't be determined for the location (see sunriseSunset
 * above) - callers must treat that as "no timing data available", never fall
 * back to a guessed schedule.
 */
export function computeChoghadiyaWindows(date: Date, lat: number, lon: number): ChoghadiyaWindow[] | null {
  const today = sunriseSunset(date, lat, lon);
  if (!today) return null;
  const nextDay = new Date(today.sunrise);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  const tomorrow = sunriseSunset(nextDay, lat, lon);
  if (!tomorrow) return null;

  const weekday = today.sunrise.getUTCDay();
  const daySeq = DAY_SEQUENCES[weekday];
  const nightSeq = NIGHT_SEQUENCES[weekday];

  const dayMs = today.sunset.getTime() - today.sunrise.getTime();
  const nightMs = tomorrow.sunrise.getTime() - today.sunset.getTime();
  const daySegmentMs = dayMs / 8;
  const nightSegmentMs = nightMs / 8;

  const windows: ChoghadiyaWindow[] = [];
  for (let i = 0; i < 8; i++) {
    const name = daySeq[i];
    windows.push({
      name,
      quality: QUALITY[name],
      start: new Date(today.sunrise.getTime() + i * daySegmentMs),
      end: new Date(today.sunrise.getTime() + (i + 1) * daySegmentMs),
    });
  }
  for (let i = 0; i < 8; i++) {
    const name = nightSeq[i];
    windows.push({
      name,
      quality: QUALITY[name],
      start: new Date(today.sunset.getTime() + i * nightSegmentMs),
      end: new Date(today.sunset.getTime() + (i + 1) * nightSegmentMs),
    });
  }
  return windows;
}

/** Exported so other Panchang prompt-description helpers (panchang.ts)
 * format times the same way this file already does, rather than each
 * re-implementing their own timezone-safe clock-time formatter. */
export function formatTime(d: Date, timezone: string): string {
  try {
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timezone });
  } catch {
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
}

/**
 * Compact text block describing today's real Choghadiya windows, meant to be
 * dropped straight into an assistant prompt so the model can give a specific,
 * grounded answer ("is 4pm good", "what's a better time") instead of
 * inventing one. Returns null when windows couldn't be computed (see
 * computeChoghadiyaWindows) - callers must then omit timing claims entirely
 * rather than guess.
 */
function describeOneDay(label: string, date: Date, lat: number, lon: number, timezone: string): string | null {
  const windows = computeChoghadiyaWindows(date, lat, lon);
  if (!windows) return null;
  const lines = windows.map((w) => {
    const quality = w.quality === 'good' ? 'favorable' : w.quality === 'bad' ? 'avoid' : 'neutral';
    return `${formatTime(w.start, timezone)}-${formatTime(w.end, timezone)}: ${w.name} (${quality})`;
  });
  return `${label} (${date.toLocaleDateString('en-US', { timeZone: timezone })}):\n${lines.join('\n')}`;
}

/**
 * Compact text block describing both today's AND tomorrow's real Choghadiya
 * windows, meant to be dropped straight into an assistant prompt so the
 * model can give a specific, grounded answer ("is 4pm good", "my meeting is
 * tomorrow at 11am") instead of inventing one or ignoring the question
 * because it only covered a single day. Returns null when windows couldn't
 * be computed for either day (see computeChoghadiyaWindows) - callers must
 * then omit timing claims entirely rather than guess.
 */
export function describeChoghadiyaForPrompt(today: Date, lat: number, lon: number, timezone: string): string | null {
  today = localCalendarDay(today, timezone);
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const todayBlock = describeOneDay('TODAY', today, lat, lon, timezone);
  const tomorrowBlock = describeOneDay('TOMORROW', tomorrow, lat, lon, timezone);
  if (!todayBlock || !tomorrowBlock) return null;
  return (
    `Real traditional Choghadiya time windows for this user's location (each ~1.5 hours, computed from actual ` +
    `sunrise/sunset for the correct date, never invented):\n${todayBlock}\n\n${tomorrowBlock}\n\n` +
    `MANDATORY when the user mentions or implies any specific clock time today or tomorrow (a meeting, interview, ` +
    `trip, call, or "should I do X at Y time"): you MUST explicitly name which window above that time falls into and ` +
    `whether it is favorable or to avoid - never skip this or answer only in vague generalities. If it falls in an ` +
    `"avoid" window, explicitly suggest the nearest real favorable window from the correct day's list above as a ` +
    `better alternative time. Never invent a window, name, or time that is not literally listed above, and never ` +
    `apply today's schedule to a time the user meant for tomorrow or vice versa.`
  );
}
