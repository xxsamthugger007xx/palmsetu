import { AiProvider } from '../ai/types';
import { ASTROLOGY_SYSTEM_PROMPT } from '../ai/astrologySystemPrompt';
import { AstrologySystem, BirthProfile, DailyHoroscope } from '../types/astrology';
import { computeTransitContext, computeKundli, birthInstantUtc, ENGINE_VERSION, TransitContext, TropicalSign, NAKSHATRAS } from './engine';
import { SIGN_THEMES, NAKSHATRA_TRAITS } from './signContent';
import { computePersonalNumerology } from './numerologyService';
import { computeLuckyColor } from './luckyColorService';

/** Real computed ascendant sign when exact birth time + location are on
 * file; null otherwise (never guessed) - used to add a second genuinely
 * personal factor to the lucky-colour calculation. Swallows any calculation
 * error, since a failed ascendant lookup must degrade to the Moon-sign-only
 * path, never break daily horoscope generation entirely. */
function resolveAscendantSign(profile: BirthProfile): TropicalSign | null {
  if (!profile.birthTime || profile.birthLatitude == null || profile.birthLongitude == null) return null;
  try {
    const date = birthInstantUtc(profile.birthDate, profile.birthTime, profile.timezone);
    const chart = computeKundli({ date, latitude: profile.birthLatitude, longitude: profile.birthLongitude });
    return chart.ascendantSign;
  } catch {
    return null;
  }
}

const CONTENT_VERSION = 'solune-astrology-1.0';
const STATIC_MODEL_VERSION = 'static-fallback-v1';

function subjectSignAndTrait(profile: BirthProfile, transit: TransitContext, system: AstrologySystem) {
  if (system === 'vedic') {
    const sign = profile.natal.moonSignSidereal;
    const trait = NAKSHATRA_TRAITS[profile.natal.moonNakshatra] ?? SIGN_THEMES[sign].trait;
    return { sign, theme: SIGN_THEMES[sign], traitLabel: trait, headline: `${profile.natal.moonNakshatra} Moon` };
  }
  const sign = profile.natal.sunSignTropical;
  return { sign, theme: SIGN_THEMES[sign], traitLabel: SIGN_THEMES[sign].trait, headline: `${sign} Sun` };
}

function retrogradeNote(transit: TransitContext): string | null {
  const retro = transit.planets.filter((p) => p.retrograde);
  if (retro.length === 0) return null;
  return `${retro.map((p) => p.body).join(' and ')} ${retro.length > 1 ? 'are' : 'is'} retrograde today - a traditional cue to double-check details and avoid rushing communication.`;
}

/** Deterministic, calculation-grounded static content. Never fails, never invents
 * a transit - every fact here traces back to the TransitContext/NatalSummary.
 *
 * `recentColorNames` - the lucky-colour names already used on the day(s)
 * immediately before `localDate` for this same user - lets the colour
 * calculation avoid repeating the identical wearable shade back-to-back
 * (see luckyColorService's pickShade). Pass [] when there's no known prior
 * day (e.g. generating a single date in isolation with nothing cached yet). */
export function buildStaticHoroscope(
  profile: BirthProfile,
  transit: TransitContext,
  system: AstrologySystem,
  localDate: string,
  recentColorNames: string[] = []
): Omit<DailyHoroscope, 'id' | 'userId' | 'localDate' | 'timezone' | 'createdAt' | 'updatedAt' | 'generationStatus'> {
  const { sign, theme, traitLabel, headline } = subjectSignAndTrait(profile, transit, system);
  const moonNakshatraIndex = NAKSHATRAS.indexOf(transit.moonNakshatra) + 1;
  const numerology = computePersonalNumerology(profile.birthDate, localDate, moonNakshatraIndex);
  const ascendantSign = resolveAscendantSign(profile);
  const luckyColor = computeLuckyColor(localDate, profile.natal.moonSignSidereal, ascendantSign, transit, recentColorNames);
  const retro = retrogradeNote(transit);
  const moonLine =
    system === 'vedic'
      ? `The Moon is in ${transit.moonNakshatra} nakshatra today (${transit.moonPhase}).`
      : `The Moon is in ${transit.moonSignTropical} today (${transit.moonPhase}).`;

  return {
    astrologySystem: system,
    calculationReference: `${ENGINE_VERSION} / transit ${transit.date}`,
    transitContext: transit,
    summary: `With your ${headline}, today leans into ${traitLabel}. ${moonLine}`,
    dailyTheme: theme.trait.charAt(0).toUpperCase() + theme.trait.slice(1),
    focus: { priority: theme.careerFocus, action: `Spend focused time on ${theme.careerFocus.toLowerCase()}.` },
    careerGuidance: `At work, this is a day that favors ${theme.careerFocus}. ${retro ? retro : 'Keep plans realistic rather than ambitious.'}`,
    relationshipGuidance: `In relationships, consider ${theme.loveFocus}. Reflection, not certainty - people and moods vary day to day.`,
    selfCarePrompt: `Notice when you're leaning into ${traitLabel} versus forcing it - what would gentler version of today look like?`,
    doSuggestions: [
      `Make time for ${theme.careerFocus.toLowerCase()}.`,
      `Try ${theme.loveFocus.toLowerCase()} with someone today.`,
      'Take one small break that’s actually restful, not just a scroll.',
    ],
    mindfulOfSuggestions: [
      `Watch for ${theme.caution.toLowerCase()}.`,
      retro ?? 'Notice if you’re reacting faster than the situation calls for.',
    ],
    dailyChallenge: `Today, practice ${theme.loveFocus.toLowerCase()} with one specific person.`,
    reflectionQuestion: `Where today did ${traitLabel} show up, and did you lean into it or away from it?`,
    astrologicalExplanation:
      system === 'vedic'
        ? `Vedic (sidereal, Lahiri ayanamsa approx.) - Moon in ${transit.moonNakshatra} nakshatra, pada ${transit.moonNakshatraPada}, sidereal sign ${sign}. Natal Moon: ${profile.natal.moonNakshatra}.`
        : `Western (tropical) - Sun in ${transit.sunSign}, Moon in ${transit.moonSignTropical} (${transit.moonPhase}). Natal Sun: ${profile.natal.sunSignTropical}.${retro ? ' ' + retro : ''}`,
    dataCompleteness: profile.natal.birthTimeKnown ? 'full' : 'partial',
    numerology,
    luckyColor,
    contentVersion: CONTENT_VERSION,
    profileVersion: profile.updatedAt,
  };
}

function buildAiPrompt(profile: BirthProfile, transit: TransitContext, system: AstrologySystem): string {
  // Every sign named here must match the selected system - a Vedic prompt
  // describing transiting planets in their tropical signs (or vice versa)
  // would silently mix systems in the generated guidance text, which is
  // exactly the bug this file previously had for both the Moon and every
  // other transiting planet.
  const todayMoonSign = system === 'vedic' ? transit.moonSignSidereal : transit.moonSignTropical;
  const planetList = transit.planets
    .map((p) => `${p.body} in ${system === 'vedic' ? p.signSidereal : p.sign}${p.retrograde ? ' (retrograde)' : ''}`)
    .join(', ');
  return (
    `Astrology system: ${system}.\n` +
    `Natal: Sun ${profile.natal.sunSignTropical} (tropical), Moon ${profile.natal.moonSignTropical} (tropical) / ` +
    `${profile.natal.moonSignSidereal} (sidereal), nakshatra ${profile.natal.moonNakshatra} pada ${profile.natal.moonNakshatraPada}. ` +
    `Birth time known: ${profile.natal.birthTimeKnown}.\n` +
    `Today's transits: Sun ${transit.sunSign}, Moon ${todayMoonSign} nakshatra ${transit.moonNakshatra} (${transit.moonPhase}). ` +
    `Planets: ${planetList}.\n\n` +
    `Write a JSON object with exactly these string/array fields: summary, dailyTheme, focusPriority, focusAction, ` +
    `careerGuidance, relationshipGuidance, selfCarePrompt, doSuggestions (array of 3), mindfulOfSuggestions (array of 2), ` +
    `dailyChallenge, reflectionQuestion, astrologicalExplanation. Respond with ONLY the JSON object, no prose outside it.`
  );
}

function tryParseAiJson(text: string): Record<string, any> | null {
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    const requiredStrings = ['summary', 'dailyTheme', 'focusPriority', 'focusAction', 'careerGuidance', 'relationshipGuidance', 'selfCarePrompt', 'dailyChallenge', 'reflectionQuestion', 'astrologicalExplanation'];
    for (const key of requiredStrings) {
      if (typeof parsed[key] !== 'string' || parsed[key].trim().length < 3 || parsed[key].includes('<')) return null;
    }
    if (!Array.isArray(parsed.doSuggestions) || parsed.doSuggestions.length === 0) return null;
    if (!Array.isArray(parsed.mindfulOfSuggestions) || parsed.mindfulOfSuggestions.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function generateDailyHoroscope(
  profile: BirthProfile,
  localDate: string,
  system: AstrologySystem,
  aiProvider: AiProvider,
  recentColorNames: string[] = []
): Promise<Omit<DailyHoroscope, 'id' | 'userId' | 'localDate' | 'timezone' | 'createdAt' | 'updatedAt' | 'generationStatus'>> {
  const transit = computeTransitContext(localDate);
  const staticContent = buildStaticHoroscope(profile, transit, system, localDate, recentColorNames);

  try {
    const raw = await aiProvider.complete([
      { role: 'system', content: ASTROLOGY_SYSTEM_PROMPT },
      { role: 'user', content: buildAiPrompt(profile, transit, system) },
    ]);
    const parsed = tryParseAiJson(raw);
    if (parsed) {
      return {
        ...staticContent,
        summary: parsed.summary,
        dailyTheme: parsed.dailyTheme,
        focus: { priority: parsed.focusPriority, action: parsed.focusAction },
        careerGuidance: parsed.careerGuidance,
        relationshipGuidance: parsed.relationshipGuidance,
        selfCarePrompt: parsed.selfCarePrompt,
        doSuggestions: parsed.doSuggestions,
        mindfulOfSuggestions: parsed.mindfulOfSuggestions,
        dailyChallenge: parsed.dailyChallenge,
        reflectionQuestion: parsed.reflectionQuestion,
        astrologicalExplanation: parsed.astrologicalExplanation,
      };
    }
  } catch (err) {
    console.warn('[astrology] AI generation failed, using static content:', err);
  }

  return staticContent; // modelVersion tracked at the call site via generationStatus/calculationReference
}

export { STATIC_MODEL_VERSION };
