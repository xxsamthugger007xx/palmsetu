import {
  computeKundli, computePlanetSiderealPositions, birthInstantUtc,
  KundliPlanet, PlanetPlacement, TropicalSign,
} from './engine';
import rulesData from '../gemstone/rules.json';
import { computeDashaTimeline, describeDashaTimelineForPrompt, DashaTimeline } from './dashaTimeline';

const rashiLordTable = rulesData.rashiLord as Record<TropicalSign, KundliPlanet>;

/**
 * Which real houses (whole-sign, from the real computed ascendant) are
 * traditionally relevant to each life-area question, per classical Parashari
 * house significations. Used to select which of the REAL computed house
 * placements/lords to foreground for a given question - never to invent a
 * placement that wasn't actually computed.
 */
const TOPIC_HOUSES: Record<string, { house: number; label: string }[]> = {
  career: [{ house: 10, label: 'career/public standing' }, { house: 6, label: 'daily work/service' }, { house: 2, label: 'income' }, { house: 11, label: 'gains' }],
  job: [{ house: 6, label: 'employment/service' }, { house: 10, label: 'profession' }, { house: 2, label: 'income' }, { house: 11, label: 'gains' }],
  business: [{ house: 7, label: 'partnerships' }, { house: 10, label: 'profession' }, { house: 2, label: 'income' }, { house: 11, label: 'gains' }, { house: 3, label: 'initiative/effort' }],
  money: [{ house: 2, label: 'wealth/savings' }, { house: 11, label: 'gains' }, { house: 5, label: 'speculative gains' }, { house: 9, label: 'fortune' }],
  marriage: [{ house: 7, label: 'marriage/partnership' }, { house: 2, label: 'family' }, { house: 5, label: 'romance' }],
  love: [{ house: 5, label: 'romance' }, { house: 7, label: 'partnership' }],
  education: [{ house: 4, label: 'foundational learning' }, { house: 5, label: 'intelligence' }, { house: 9, label: 'higher education' }],
  travel: [{ house: 9, label: 'long journeys' }, { house: 12, label: 'foreign residence' }, { house: 7, label: 'foreign connections' }],
  property: [{ house: 4, label: 'home/property' }, { house: 2, label: 'assets' }, { house: 11, label: 'gains' }],
  success: [{ house: 10, label: 'recognition' }, { house: 11, label: 'gains' }, { house: 9, label: 'fortune' }, { house: 1, label: 'self/vitality' }],
};

/** Best-effort topic guess from the message text - a cheap keyword match
 * (same design choice as intentDetection.ts's heuristics: no extra AI call),
 * only used to pick which real houses to foreground, never to gate whether
 * real data is shown at all. Defaults to the general "success" house set. */
export function topicHousesFromMessage(message: string): { house: number; label: string }[] {
  const text = message.toLowerCase();
  if (/\b(marry|married|marriage|wedding)\b/.test(text)) return TOPIC_HOUSES.marriage;
  if (/\b(love|relationship|partner|boyfriend|girlfriend|crush|dating|ex\b)\b/.test(text)) return TOPIC_HOUSES.love;
  if (/\b(business|startup|venture)\b/.test(text)) return TOPIC_HOUSES.business;
  if (/\b(jobs?|promot\w*|employ\w*)\b/.test(text)) return TOPIC_HOUSES.job;
  if (/\b(career\w*|profession\w*)\b/.test(text)) return TOPIC_HOUSES.career;
  if (/\b(money|financ\w*|wealth\w*|income|rich|salary)\b/.test(text)) return TOPIC_HOUSES.money;
  if (/\b(exam|study|education|college|degree)\b/.test(text)) return TOPIC_HOUSES.education;
  if (/\b(travel|abroad|foreign|settle|migrat|visa)\b/.test(text)) return TOPIC_HOUSES.travel;
  if (/\b(property|flat|land|real estate)\b/.test(text)) return TOPIC_HOUSES.property;
  return TOPIC_HOUSES.success;
}

export interface PredictiveAstrologyContext {
  birthTimeKnown: boolean;
  ascendantSign: TropicalSign;
  placements: PlanetPlacement[];
  transits: { planet: KundliPlanet; sign: TropicalSign; house: number }[];
  dasha: DashaTimeline;
}

/**
 * Builds the real, computed D1 (Rashi) chart - ascendant, whole-sign house
 * placements for all 9 grahas - plus real CURRENT transit positions (as of
 * `asOf`) expressed as houses from the same real natal ascendant, plus the
 * real dasha/antardasha/pratyantardasha timeline. Everything here comes from
 * deterministic ephemeris math (astronomy-engine) and the fixed Vimshottari
 * formula - nothing is invented. Returns null when birth time/location are
 * missing (computeKundli requires both) - callers must then not claim house-
 * or ascendant-based analysis at all.
 */
export function buildPredictiveAstrologyContext(opts: {
  birthDate: string; birthTime: string | null; timezone: string | null;
  latitude: number; longitude: number; birthTimeKnown: boolean; asOf?: Date;
}): PredictiveAstrologyContext | null {
  if (!opts.birthTime) return null; // houses/ascendant require a real birth time - never guessed
  const asOf = opts.asOf ?? new Date();
  try {
    const birthInstant = birthInstantUtc(opts.birthDate, opts.birthTime, opts.timezone);
    const chart = computeKundli({ date: birthInstant, latitude: opts.latitude, longitude: opts.longitude }, asOf);
    const lagna = chart.placements.find((p) => p.planet === 'Lagna')!;

    const currentPositions = computePlanetSiderealPositions(asOf);
    const transits = currentPositions.map((t) => ({
      planet: t.planet,
      sign: t.sign,
      house: ((t.signIndex - lagna.signIndex + 12) % 12) + 1,
    }));

    const dasha = computeDashaTimeline(opts.birthDate, opts.birthTime, opts.timezone, opts.latitude, opts.longitude, asOf);
    if (!dasha) return null;

    return {
      birthTimeKnown: opts.birthTimeKnown,
      ascendantSign: lagna.sign,
      placements: chart.placements,
      transits,
      dasha,
    };
  } catch {
    return null;
  }
}

function houseLordPlacement(ctx: PredictiveAstrologyContext, house: number): { lord: KundliPlanet; lordHouse: number } | null {
  const occupant = ctx.placements.find((p) => p.house === house && p.planet !== 'Lagna');
  // The sign occupying this house (whole-sign system: the house's own sign,
  // found via any placement's signIndex arithmetic relative to the ascendant)
  const signIndex = (ctx.placements.find((p) => p.planet === 'Lagna')!.signIndex + house - 1) % 12;
  const houseSign = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'][signIndex] as TropicalSign;
  const lord = rashiLordTable[houseSign];
  const lordPlacement = ctx.placements.find((p) => p.planet === lord);
  if (!lord || !lordPlacement) return null;
  return { lord, lordHouse: lordPlacement.house };
}

/**
 * Compact text block describing the real D1 chart + house lords + real
 * current transits, selected by topic (only the houses actually relevant to
 * what the user asked, per classical house significations) - dropped into
 * the assistant prompt alongside the dasha timeline so domain-specific
 * reasoning (10th house/lord for career, 7th for marriage, etc.) uses real
 * computed placements instead of generic astrology trivia.
 */
export function describePredictiveContextForPrompt(ctx: PredictiveAstrologyContext, message: string): string {
  const houses = topicHousesFromMessage(message);
  const houseLines = houses.map(({ house, label }) => {
    const occupants = ctx.placements.filter((p) => p.house === house && p.planet !== 'Lagna').map((p) => p.planet);
    const lordInfo = houseLordPlacement(ctx, house);
    const occupantsText = occupants.length ? `occupied by ${occupants.join(', ')}` : 'no planets placed there';
    const lordText = lordInfo ? `its lord ${lordInfo.lord} sits in house ${lordInfo.lordHouse}` : 'lord unknown';
    return `  - House ${house} (${label}): ${occupantsText}; ${lordText}.`;
  }).join('\n');

  // The FULL real placement table for all 9 grahas, not just the
  // topic-filtered houses above - without this, a planet the model wants to
  // mention that falls outside the topic's selected houses has NO real data
  // backing it, and the model will guess/invent a house for it (a confirmed
  // real failure: it stated a wrong house for a planet in an earlier reply,
  // then had to self-correct mid-conversation - unacceptable for a paid,
  // per-question feature). Every planet it could possibly want to reference
  // must always have a real, correct house available right here.
  const fullPlacementLines = ctx.placements
    .filter((p) => p.planet !== 'Lagna')
    .map((p) => `  - ${p.planet}: house ${p.house} (${p.sign}).`)
    .join('\n');

  const relevantTransitPlanets: KundliPlanet[] = ['Jupiter', 'Saturn', 'Rahu', 'Ketu'];
  const transitLines = ctx.transits
    .filter((t) => relevantTransitPlanets.includes(t.planet))
    .map((t) => `  - ${t.planet} is currently transiting house ${t.house} (${t.sign}). This is where it moves through today, NOT its birth placement: never say ${t.planet} "sits in" or "is placed in" house ${t.house} unless the birth table above says so.`)
    .join('\n');

  return (
    `Real D1 (Rashi) birth chart computed from this user's actual birth data (whole-sign houses, approximate Lahiri ` +
    `ayanamsa - never invented):\n` +
    `Ascendant (Lagna): ${ctx.ascendantSign}.\n` +
    `COMPLETE real placement table for all 9 planets - if you mention ANY planet's house anywhere in your answer, it ` +
    `MUST exactly match its entry here, with no exceptions:\n${fullPlacementLines}\n` +
    `Houses most relevant to this specific question:\n${houseLines}\n` +
    `Real current transits (as of today) relevant to timing:\n${transitLines}\n` +
    `${describeDashaTimelineForPrompt(ctx.dasha)}\n\n` +
    `IMPORTANT DATA BOUNDARY: this is genuinely all the calculated chart data available - there is no divisional ` +
    `chart (D9/D10/etc.), no yoga detection, no planetary strength/shadbala/ashtakavarga, and no aspect calculation in ` +
    `this system yet. Use ONLY the house/lord/transit/dasha facts literally given above for your reasoning. Never ` +
    `invent a yoga, a divisional chart placement, a planetary strength verdict, or an aspect that isn't stated here - ` +
    `if the user asks about one of those specifically, say plainly that this isn't calculated yet rather than guessing. ` +
    `CRITICAL: if a planet's house isn't literally listed in the COMPLETE placement table above, you have no real data ` +
    `for it - do not mention that planet's house at all rather than guessing one. Never issue a mid-conversation ` +
    `"correction" - get it right the first time by checking every placement against the table above before you write it.`
  );
}
