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
  /** Real antardasha (sub-period) within the current mahadasha - the one
   * containing `asOf`, plus the next few after it. A mahadasha alone only
   * gives ONE big transition date for the user's entire current multi-year
   * era, which means every different question ("when will I marry", "when
   * will I succeed", "when will I be rich") would otherwise all get pushed
   * to that same single date - genuinely honest (nothing invented), but
   * repetitive and unhelpful. Antardashas give several real, closer-in
   * nearer-term transition dates within the same mahadasha to actually
   * differentiate between questions. */
  currentAntardasha: DashaTimelineEntry;
  upcomingAntardashas: DashaTimelineEntry[];
  /** Real pratyantardasha (sub-sub-period) within the current antardasha -
   * same deterministic nested formula one level deeper, giving an even
   * nearer-term real date (typically weeks to a few months out) when the
   * user's question calls for the most specific real timing available. */
  currentPratyantardasha: DashaTimelineEntry;
  /** Future pratyantardashas after the current one, still within the same
   * antardasha - the nearest genuinely FUTURE windows available, used so a
   * "when will X happen" question about a period that is already active can
   * still be answered with a real next window instead of re-presenting the
   * active one as if it hasn't started. */
  upcomingPratyantardashas: DashaTimelineEntry[];
  /** The exact instant these periods were classified against - every entry
   * above is guaranteed by construction to be CURRENT (contains this instant)
   * or FUTURE (starts after it); nothing here is ever PAST. */
  asOfIso: string;
}

/**
 * Real Vimshottari antardasha (sub-period) breakdown of one mahadasha, per
 * the standard formula: the antardasha sequence starts at the mahadasha's
 * own lord and cycles through DASHA_ORDER from there, each sub-period's
 * share of the mahadasha's total span proportional to that sub-lord's own
 * dasha length out of the full 120-year cycle. Deterministic, not invented.
 */
export function computeAntardashasForMahadasha(mahadashaLord: KundliPlanet, start: Date, end: Date): DashaTimelineEntry[] {
  const startIdx = DASHA_ORDER.indexOf(mahadashaLord);
  const sequence = DASHA_ORDER.map((_, i) => DASHA_ORDER[(startIdx + i) % DASHA_ORDER.length]);
  const totalMs = end.getTime() - start.getTime();
  let cursor = start.getTime();
  const periods: DashaTimelineEntry[] = [];
  for (const lord of sequence) {
    const shareMs = totalMs * (DASHA_YEARS[lord] / 120);
    const periodStart = cursor;
    cursor += shareMs;
    periods.push({ lord, startDate: new Date(periodStart).toISOString(), endDate: new Date(cursor).toISOString() });
  }
  return periods;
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

/** Same thematic meaning as meaningFor, but with the mahadasha-length framing
 * ("A 7-year period...") stripped - reused for an antardasha (sub-period),
 * whose actual duration is a fraction of that, so stating the full
 * mahadasha's year count there would be factually wrong. */
function themeFor(lord: KundliPlanet): string {
  return meaningFor(lord).replace(/^An? \d+-year period.*?\btraditionally\b\s*/i, 'Traditionally ');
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

    const antardashas = computeAntardashasForMahadasha(current.lord, new Date(current.startDate), new Date(current.endDate));
    const asOfMs = asOf.getTime();
    const currentAntardashaIdx = antardashas.findIndex((p) => asOfMs >= new Date(p.startDate).getTime() && asOfMs < new Date(p.endDate).getTime());
    const currentAntardasha = antardashas[currentAntardashaIdx] ?? antardashas[0];
    // The next few sub-periods, continuing into the next mahadasha when the current one is nearly over (otherwise a
    // chart near the end of a mahadasha would have no future sub-periods to answer "when" questions with).
    const nextMahadashaAntardashas = computeAntardashasForMahadasha(nextLord, nextStart, nextEnd);
    const upcomingAntardashas = currentAntardashaIdx >= 0
      ? [...antardashas.slice(currentAntardashaIdx + 1), ...nextMahadashaAntardashas].slice(0, 3)
      : [];

    // Same nested formula one level deeper: pratyantardashas within the
    // current antardasha, using whichever one genuinely contains `asOf`.
    const pratyantardashas = computeAntardashasForMahadasha(
      currentAntardasha.lord, new Date(currentAntardasha.startDate), new Date(currentAntardasha.endDate),
    );
    const currentPratyantardashaIdx = pratyantardashas.findIndex((p) => asOfMs >= new Date(p.startDate).getTime() && asOfMs < new Date(p.endDate).getTime());
    const currentPratyantardasha = pratyantardashas[currentPratyantardashaIdx] ?? pratyantardashas[0];
    const upcomingPratyantardashas = currentPratyantardashaIdx >= 0 ? pratyantardashas.slice(currentPratyantardashaIdx + 1) : [];

    return {
      current: { lord: current.lord, startDate: current.startDate, endDate: current.endDate },
      next: { lord: nextLord, startDate: nextStart.toISOString(), endDate: nextEnd.toISOString() },
      currentAntardasha,
      upcomingAntardashas,
      currentPratyantardasha,
      upcomingPratyantardashas,
      asOfIso: asOf.toISOString(),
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
  const today = monthYear(timeline.asOfIso);
  const todayFull = (() => {
    try {
      return new Date(timeline.asOfIso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Kolkata' });
    } catch {
      return timeline.asOfIso.slice(0, 10);
    }
  })();

  const upcomingAntardashaLines = timeline.upcomingAntardashas
    .map((p) => `  - ${p.lord} antardasha: FUTURE, has not started yet - begins ${monthYear(p.startDate)}, runs until ${monthYear(p.endDate)}. ${themeFor(p.lord)}`)
    .join('\n');
  const upcomingPratyantardashaLines = timeline.upcomingPratyantardashas
    .map((p) => `  - ${p.lord} pratyantardasha: FUTURE, has not started yet - begins ${monthYear(p.startDate)}, runs until ${monthYear(p.endDate)}. ${themeFor(p.lord)}`)
    .join('\n');

  return (
    `CURRENT_DATE: ${todayFull} (Asia/Kolkata). Every status label below (CURRENTLY ACTIVE vs FUTURE) is already ` +
    `computed against this exact date in code - trust these labels completely, never re-derive or second-guess past/ ` +
    `present/future yourself from the raw dates alone.\n\n` +
    `Real Vimshottari dasha (planetary period) timeline computed from this user's actual birth chart (never invented):\n` +
    `BIG-PICTURE ERA: ${timeline.current.lord} mahadasha - CURRENTLY ACTIVE, running until ${monthYear(timeline.current.endDate)}, ` +
    `then ${timeline.next.lord} mahadasha begins (FUTURE, about ${DASHA_YEARS[timeline.next.lord]} years). ` +
    `${meaningFor(timeline.current.lord)}\n` +
    `NEARER-TERM SUB-PERIOD (antardasha): ${timeline.currentAntardasha.lord} - CURRENTLY ACTIVE, started ${monthYear(timeline.currentAntardasha.startDate)}, ` +
    `continues until ${monthYear(timeline.currentAntardasha.endDate)}. ${themeFor(timeline.currentAntardasha.lord)}\n` +
    `MOST SPECIFIC NEAR-TERM WINDOW (pratyantardasha, within the antardasha above): ${timeline.currentPratyantardasha.lord} - ` +
    `CURRENTLY ACTIVE as of ${today}, started ${monthYear(timeline.currentPratyantardasha.startDate)}, continues until ` +
    `${monthYear(timeline.currentPratyantardasha.endDate)}. ${themeFor(timeline.currentPratyantardasha.lord)}\n` +
    (upcomingPratyantardashaLines ? `NEXT FUTURE WINDOWS (pratyantardashas, nearest-term):\n${upcomingPratyantardashaLines}\n` : '') +
    (upcomingAntardashaLines ? `FUTURE SUB-PERIODS (antardashas) after the current one:\n${upcomingAntardashaLines}\n` : '') +
    `\nSTRICT RULES - violating any of these is a critical error:\n` +
    `1. A period explicitly labeled CURRENTLY ACTIVE must NEVER be presented as if it has not started - say it is ` +
    `already running (as of ${todayFull}) and describe it from today until its end date. Users ask about their ` +
    `future, so do not mention when it started.\n` +
    `2. A period labeled FUTURE must NEVER be presented as already happening or as a past event.\n` +
    `3. State each real date/window only ONCE in your answer - do not restate the same month/date again as a separate ` +
    `standalone sentence or beat elsewhere in the reply; that reads as repetitive and contradictory.\n` +
    `4. When the user asks "when will X happen" and the most relevant real period above is CURRENTLY ACTIVE, say so, ` +
    `then ALSO name the next genuinely FUTURE window from the lists above (if one exists) as what comes after - never ` +
    `stop at just the active one, and never imply the active one has not started.\n` +
    `5. Pick whichever real period above is most relevant to what they actually asked, rather than defaulting to the ` +
    `same single period for every different topic. Love/relationship questions suit a Venus-ruled period; career/ ` +
    `recognition questions suit Sun/Saturn/Mercury; money questions suit Jupiter/Mercury/Venus; release/endings suit Ketu.\n` +
    `6. Never invent any date, period name, status label, or planetary period beyond what is literally given above.`
  );
}
