import { AiProvider } from '../ai/types';
import { MARRIAGE_MATCHING_SYSTEM_PROMPT } from '../ai/matchingSystemPrompt';
import { MatchCalculationResult } from './types';

/**
 * AI prose layer over a MatchCalculationResult - never touches the real
 * scores, only explains them. Modeled on
 * relationships/relationshipReportService.ts's generateSharedReport: build
 * a prompt from real computed facts, call the AI, validate the shape, and
 * on ANY failure (throw, malformed JSON, missing/invalid fields) fall back
 * to a clearly-labeled "unavailable" structure rather than failing the
 * whole report - a bad AI response must never block report creation or
 * corrupt calculationResult.
 */
export interface MatchAiInterpretations {
  available: boolean;
  kootaExplanations: Record<string, string>;
  bhavaExplanations: Record<string, string>;
  grahaExplanations: Record<string, string>;
  doshaExplanations: Record<string, string>;
  karmicConnection: string;
  muchMoreToKnow: { compatibleNumbers: number[]; compatibleColours: string[]; note: string };
}

const UNAVAILABLE: MatchAiInterpretations = {
  available: false,
  kootaExplanations: {},
  bhavaExplanations: {},
  grahaExplanations: {},
  doshaExplanations: {},
  karmicConnection: 'Interpretation unavailable right now - your scores above are complete and accurate; the written explanation could not be generated.',
  muchMoreToKnow: { compatibleNumbers: [], compatibleColours: [], note: 'Unavailable.' },
};

function buildPrompt(result: MatchCalculationResult): string {
  return (
    `Guna Milan (${result.gunaMilan.totalObtained}/${result.gunaMilan.totalMax}): ` +
    `${result.gunaMilan.kootas.map((k) => `${k.name}=${k.obtainedPoints}/${k.maxPoints} (${k.basis})`).join('; ')}\n\n` +
    `Bhava Milan (${result.bhavaMilan.totalObtained}/${result.bhavaMilan.totalMax}, unavailable max ${result.bhavaMilan.unavailableMax}): ` +
    `${result.bhavaMilan.categories.map((c) => (c.result.available ? `${c.name}=${c.result.obtainedPoints}/${c.maxPoints} (${c.result.basis})` : `${c.name}=unavailable (${c.result.reason})`)).join('; ')}\n\n` +
    `Graha Milan (${result.grahaMilan.totalObtained}/${result.grahaMilan.totalMax}, unavailable max ${result.grahaMilan.unavailableMax}): ` +
    `${result.grahaMilan.categories.map((c) => (c.result.available ? `${c.name}=${c.result.obtainedPoints}/${c.maxPoints} (${c.result.basis})` : `${c.name}=unavailable (${c.result.reason})`)).join('; ')}\n\n` +
    `Doshas: ${result.doshas.length === 0 ? 'none detected' : result.doshas.map((d) => `${d.name}=${d.presence ? (d.severity ?? 'present') : 'absent'} (${d.basis})`).join('; ')}\n\n` +
    `Data quality: profile A birth time known=${result.dataQuality.profileABirthTimeKnown}, profile B birth time known=${result.dataQuality.profileBBirthTimeKnown}.\n\n` +
    'Respond with ONLY the JSON object described in your instructions.'
  );
}

function isRecordOfStrings(v: unknown): v is Record<string, string> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  return Object.values(v).every((x) => typeof x === 'string' && x.trim().length > 0);
}

function validate(raw: string, result: MatchCalculationResult): MatchAiInterpretations | null {
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);

    if (!isRecordOfStrings(parsed.kootaExplanations)) return null;
    if (!isRecordOfStrings(parsed.bhavaExplanations)) return null;
    if (!isRecordOfStrings(parsed.grahaExplanations)) return null;
    if (!isRecordOfStrings(parsed.doshaExplanations)) return null;
    if (typeof parsed.karmicConnection !== 'string' || parsed.karmicConnection.trim().length < 3) return null;

    const mmtk = parsed.muchMoreToKnow;
    if (typeof mmtk !== 'object' || mmtk === null) return null;
    if (!Array.isArray(mmtk.compatibleNumbers) || !mmtk.compatibleNumbers.every((n: unknown) => typeof n === 'number')) return null;
    if (!Array.isArray(mmtk.compatibleColours) || !mmtk.compatibleColours.every((c: unknown) => typeof c === 'string')) return null;

    // Every koota/category/dosha name the engine actually produced must be
    // explained - a response missing coverage is treated as malformed
    // rather than silently shipped with gaps.
    const kootaNames = result.gunaMilan.kootas.map((k) => k.name);
    const bhavaNames = result.bhavaMilan.categories.map((c) => c.name);
    const grahaNames = result.grahaMilan.categories.map((c) => c.name);
    const doshaNames = result.doshas.map((d) => d.name);
    if (!kootaNames.every((n) => n in parsed.kootaExplanations)) return null;
    if (!bhavaNames.every((n) => n in parsed.bhavaExplanations)) return null;
    if (!grahaNames.every((n) => n in parsed.grahaExplanations)) return null;
    if (!doshaNames.every((n) => n in parsed.doshaExplanations)) return null;

    return {
      available: true,
      kootaExplanations: parsed.kootaExplanations,
      bhavaExplanations: parsed.bhavaExplanations,
      grahaExplanations: parsed.grahaExplanations,
      doshaExplanations: parsed.doshaExplanations,
      karmicConnection: parsed.karmicConnection,
      muchMoreToKnow: {
        compatibleNumbers: mmtk.compatibleNumbers,
        compatibleColours: mmtk.compatibleColours,
        note: typeof mmtk.note === 'string' ? mmtk.note : '',
      },
    };
  } catch {
    return null;
  }
}

export async function generateMatchInterpretations(
  result: MatchCalculationResult,
  aiProvider: AiProvider,
): Promise<MatchAiInterpretations> {
  try {
    const raw = await aiProvider.complete([
      { role: 'system', content: MARRIAGE_MATCHING_SYSTEM_PROMPT },
      { role: 'user', content: buildPrompt(result) },
    ], { feature: 'matching', operation: 'compatibility_report' });
    const parsed = validate(raw, result);
    if (parsed) return parsed;
    console.warn('[matching] AI interpretation response failed shape validation - storing report with scores only.');
  } catch (err) {
    console.warn('[matching] AI interpretation generation failed - storing report with scores only:', err);
  }
  return UNAVAILABLE;
}
