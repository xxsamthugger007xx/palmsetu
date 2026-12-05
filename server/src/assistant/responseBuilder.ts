import { AiProvider } from '../ai/types';
import { AssistantFeature, AssistantMessage, userIdentities } from '../data/store';
import type { BirthProfile } from '../types/astrology';
import { AssistantConfig } from '../data/assistantConfig';
import { buildAssistantSystemPrompt } from './systemPrompts';
import {
  detectFeature, detectFeatureHeuristic, detectAstrologyTopic,
  detectTarotCard, detectGemstonePlanet, detectVastuDirection, detectPalmCategory,
} from './intentDetection';
import { getAstrologyKnowledge } from '../astrology/knowledgeBase/knowledgeBaseService';
import { buildGemstoneDefinition } from '../gemstone/recommendationEngine';
import { getDirectionEntry } from '../vastu/knowledgeEngine';
import { getKnowledgeEntriesByCategory } from '../palmistry/knowledgeBase/knowledgeBaseService';
import { retrieveUserData, retrieveUserDataForFeature, hasDataFor, UserFeatureData } from './dataRetrieval';
import { evaluateEntitlement, PremiumCard } from './entitlementCheck';
import { containsCrisisLanguage, CRISIS_RESPONSE } from '../ai/crisisDetection';
import { classifyMode, generationOptionsForMode, AssistantMode } from './modeClassifier';
import { answerWithoutAi } from './offlineKnowledge';
import { chartAnswer, normalizeQuestion } from './chartAnswers';
import { retrieveRelevantMemories, extractAndStoreFacts } from '../memory/memoryService';
import { describeChoghadiyaForPrompt, localCalendarDay } from '../astrology/choghadiya';
import { describePanchangTimingsForPrompt, computeShubhMuhuratWindows } from '../astrology/panchang';
import { computeDashaTimeline, describeDashaTimelineForPrompt } from '../astrology/dashaTimeline';
import { describeDayForPrompt, dayStrength } from '../astrology/dayStrength';
import { buildPredictiveAstrologyContext, describePredictiveContextForPrompt } from '../astrology/predictiveContext';

const FEATURES_NOT_IMPLEMENTED = ['numerology', 'moolaank', 'bhagyank'];

export interface AssistantReplyResult {
  reply: string;
  detectedFeature: AssistantFeature | null;
  premiumCard: PremiumCard | null;
  suggestedFollowUps: string[];
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  success: boolean;
  /** FAST / DEEP_ANALYSIS / PREMIUM_REPORT classification (see
   * modeClassifier.ts). Null when no AI call happened at all (crisis
   * response, unimplemented-feature notice, unknown feature, or no data on
   * file) - there is no "mode" to speak of when nothing was generated. */
  mode: AssistantMode | null;
  /** Real wall-clock timing instrumentation through the pipeline, in ms.
   * Undefined stages mean that step was skipped (e.g. no AI call needed). */
  timings: {
    intentDetectionMs?: number;
    dataRetrievalMs?: number;
    timeToFirstTokenMs?: number;
    generationMs?: number;
    totalMs: number;
  };
}

export interface StageEvent {
  key: string;
  label: string;
}

/**
 * Fired at each REAL pipeline step as it genuinely happens - never ahead of
 * the work it describes. The label only becomes feature-specific (e.g.
 * "Accessing your Kundli...") once detectFeature() has actually resolved a
 * feature AND retrieveUserData() has actually returned real data for it;
 * before that it stays generic. There are no artificial delays here - a
 * stage fires and the pipeline moves on immediately once the real step it
 * describes completes.
 */
export type OnStage = (event: StageEvent) => void;

/**
 * Rough token estimate: ~4 characters per token, same ballpark heuristic used
 * by most providers for English text. This is NOT real token metering - there
 * is none anywhere in this codebase - it exists only so the admin panel has
 * an honestly-labeled directional number instead of nothing. Cost estimate
 * uses a documented flat assumed rate, same honesty framing as
 * server/src/data/pricing.ts's assumed billing table.
 */
export const ASSUMED_COST_PER_1K_INPUT_TOKENS_CENTS = 0.3;
export const ASSUMED_COST_PER_1K_OUTPUT_TOKENS_CENTS = 1.5;

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function estimateCostCents(inputTokens: number, outputTokens: number): number {
  return (inputTokens / 1000) * ASSUMED_COST_PER_1K_INPUT_TOKENS_CENTS +
    (outputTokens / 1000) * ASSUMED_COST_PER_1K_OUTPUT_TOKENS_CENTS;
}

class AiDisabledError extends Error {}
const NO_AI_PROVIDER: AiProvider = {
  complete: async () => { throw new AiDisabledError('AI disabled for this plan'); },
} as unknown as AiProvider;

function isAiDisabled(p: AiProvider): boolean { return p === NO_AI_PROVIDER; }

function humanize(id: string): string {
  return id.replace(/^major-\d+-/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Plain-language answer built only from the user's stored free-tier data (used when the AI is off for the plan). */
function describeForUser(feature: AssistantFeature, data: UserFeatureData): string {
  switch (feature) {
    case 'tarot': {
      const r = data.tarot!;
      const cards = r.draws.map((d) => `${d.positionName}: ${humanize(d.cardId)}${d.orientation === 'reversed' ? ' (reversed)' : ''}`).join('\n');
      return `Your latest ${humanize(r.spreadType)} reading:\n${cards}` + (r.interpretation?.overallInterpretation ? `\n\n${r.interpretation.overallInterpretation}` : '');
    }
    case 'astrology': {
      const profile = data.astrology.profile!;
      const h = data.astrology.latestHoroscope;
      const moon = profile.natal.moonSignSidereal ?? profile.natal.moonSignTropical;
      return `Your moon sign is ${moon} (${profile.preferredSystem} system).` + (h ? `\n\nToday's horoscope: ${h.summary}` : '');
    }
    case 'gemstone': {
      const r = data.gemstone!;
      return r.primary.gemstone
        ? `Your recommended gemstone is ${r.primary.gemstone.nameEnglish} (${r.primary.gemstone.nameHindi}).\n\n${r.primary.ruleExplanation}`
        : `A gemstone couldn't be recommended from your chart data: ${r.primary.reasonUnavailable ?? 'unknown reason'}.`;
    }
    case 'vastu': {
      const r = data.vastu!;
      return `Your Vastu report:\n` + r.roomAnalyses.map((a) => `- ${a.roomLabel} facing ${a.direction}: ${a.alignment}`).join('\n');
    }
    case 'palm': {
      const r = data.palm!;
      return `From your palm reading:\n` + r.freeReading.sections.map((x: { title: string; text: string }) => `${x.title}: ${x.text}`).join('\n');
    }
    default:
      return '';
  }
}

const DEFAULT_FREE_NOTE = '\n\nUpgrade to Premium to chat with the full AI assistant about anything.';

function mentionsUnimplementedFeature(message: string): string | null {
  const text = message.toLowerCase();
  for (const kw of FEATURES_NOT_IMPLEMENTED) {
    if (text.includes(kw)) return kw;
  }
  return null;
}

function describeFreeData(feature: AssistantFeature, data: UserFeatureData): string {
  switch (feature) {
    case 'tarot': {
      const r = data.tarot!;
      const cards = r.draws.map((d) => `${d.positionName}: ${d.cardId} (${d.orientation})`).join('; ');
      let text = `Latest tarot reading (${r.readingType}, ${r.spreadType}): ${cards}. ` +
        `Static interpretation available: ${r.interpretation ? 'yes' : 'not generated yet'}. ` +
        `Detailed AI report status: ${r.detailedReportStatus}.`;
      // Real second-most-recent reading, only when one genuinely exists -
      // supports "compare my last two readings" without inventing a second
      // reading when the user has only ever taken one.
      if (data.tarotRecent.length >= 2) {
        const prev = data.tarotRecent[1];
        const prevCards = prev.draws.map((d) => `${d.positionName}: ${d.cardId} (${d.orientation})`).join('; ');
        text += ` Previous tarot reading (${prev.createdAt.slice(0, 10)}, ${prev.readingType}, ${prev.spreadType}): ${prevCards}.`;
      }
      return text;
    }
    case 'astrology': {
      const profile = data.astrology.profile!;
      const h = data.astrology.latestHoroscope;
      return `Birth profile on file (system: ${profile.preferredSystem}, moon sign: ${profile.natal.moonSignSidereal ?? profile.natal.moonSignTropical}). ` +
        (h ? `Latest daily horoscope (${h.localDate}): ${h.summary}` : 'No daily horoscope generated yet.');
    }
    case 'gemstone': {
      const r = data.gemstone!;
      return r.primary.gemstone
        ? `Recommended gemstone: ${r.primary.gemstone.nameEnglish} (${r.primary.gemstone.nameHindi}), rule: ${r.primary.ruleExplanation}.`
        : `No gemstone could be recommended from available chart data: ${r.primary.reasonUnavailable ?? 'unknown reason'}.`;
    }
    case 'vastu': {
      const r = data.vastu!;
      const rooms = r.roomAnalyses.map((a) => `${a.roomLabel} facing ${a.direction} (${a.alignment})`).join('; ');
      return `Vastu report room analysis: ${rooms}.`;
    }
    case 'palm': {
      const r = data.palm!;
      const sections = r.freeReading.sections.map((s: { title: string; text: string }) => `${s.title}: ${s.text}`).join('; ');
      let text = `Palm reading sections: ${sections}.`;
      // Real uncertain-feature notes (e.g. why the fate line wasn't
      // detected) so the assistant can give a genuine answer to "why
      // wasn't my fate line detected" instead of a generic non-answer.
      if (r.analysis.uncertainFeatures.length > 0) {
        text += ` Features not confidently detected in this photo, with the honest reason: ${r.analysis.uncertainFeatures.join(' ')}`;
      }
      // Real second-most-recent reading, only when one genuinely exists -
      // supports "compare my last two palm readings" without inventing a
      // second reading when the user has only ever taken one. Only
      // free-tier-safe section titles/text, never premium report text.
      if (data.palmRecent.length >= 2) {
        const prev = data.palmRecent[1];
        const prevSections = prev.freeReading.sections.map((s: { title: string; text: string }) => `${s.title}: ${s.text}`).join('; ');
        text += ` Previous palm reading (${prev.createdAt.slice(0, 10)}): ${prevSections}.`;
      }
      return text;
    }
    default:
      return '';
  }
}

function noDataMessage(feature: AssistantFeature, config: AssistantConfig): string {
  const labels: Record<string, { what: string; where: string }> = {
    tarot: { what: 'tarot reading', where: 'the Tarot section' },
    astrology: { what: 'birth profile', where: 'Daily Cosmic Guidance' },
    gemstone: { what: 'gemstone report', where: 'the Gemstone section' },
    vastu: { what: 'vastu report', where: 'the Vastu Compass section' },
    palm: { what: 'palm reading', where: 'the Palm Scan section' },
  };
  const l = labels[feature as string];
  if (!l) return "I don't have any data on file for that yet.";
  return `You don't have a ${l.what} on file yet, so I can't answer from real data. Head to ${l.where} to set that up first, and I'll be able to help once it exists.`;
}

/** Feature-specific "retrieving" labels, only ever used AFTER real data for
 * that feature has actually been retrieved - see OnStage doc above. */
function dataStageLabel(feature: AssistantFeature): string {
  switch (feature) {
    case 'astrology': return 'Accessing your Kundli...';
    case 'tarot': return 'Reviewing your tarot draw...';
    case 'gemstone': return 'Checking your gemstone recommendation...';
    case 'vastu': return 'Reviewing your Vastu report...';
    case 'palm': return 'Reading your palm analysis...';
    default: return 'Gathering your data...';
  }
}

// Same generic, personal-prediction-style prompts as GET
// /assistant/suggested-questions (routes/assistant.ts) - kept here too so the
// follow-up chips shown AFTER a reply read like real astrologer questions a
// user would actually keep asking, not a flat "what can you help with?" the
// moment the first question has been answered.
// A lightweight topic tag (not a separate classifier/AI call) so the model's
// "personal interpretation" step is anchored to the right life area instead
// of guessing - "career_success" vs "business" vs "marriage" etc. changes
// which real dasha-lord meaning is relevant to foreground, even though the
// underlying computed timeline is the same. Shared between the small-talk
// ('unknown' feature) branch and the grounded-astrology branch below.
/** About a particular, near day ("how will my meeting go today"), as opposed to "when in my life will X happen". */
export function isDayQuestion(message: string): boolean {
  if (/\bwhen (will|do|does|is|should)\b/i.test(message)) return false;
  return /\b(today|tonight|tomorrow|this (morning|afternoon|evening))\b|\b(at|by) \d{1,2}([:.]\d{2})? ?(am|pm|o'clock)\b/i.test(message);
}

/** The computed facts the built-in (no AI) answers use: planetary periods, and the asked-about day. */
function offlineAstrology(message: string, profile: BirthProfile | null | undefined) {
  if (!profile || profile.birthLatitude == null || profile.birthLongitude == null) return {};
  const timeline = computeDashaTimeline(profile.birthDate, profile.birthTime, profile.timezone, profile.birthLatitude, profile.birthLongitude);
  if (!isDayQuestion(message)) return { timeline };
  const tomorrow = /\btomorrow\b/i.test(message);
  const now = new Date();
  const when = tomorrow ? new Date(now.getTime() + 86_400_000) : now;
  const strength = dayStrength({ moonSign: profile.natal.moonSignSidereal, nakshatra: profile.natal.moonNakshatra }, when);
  const clock = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: profile.timezone });
  // Waking hours only: nobody wants a 5 AM "best time" for a meeting.
  const hour = (d: Date) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: profile.timezone }).format(d));
  const next = computeShubhMuhuratWindows(localCalendarDay(when, profile.timezone), profile.birthLatitude, profile.birthLongitude)
    ?.find((w) => (tomorrow || w.end > now) && hour(w.start) >= 8 && hour(w.start) < 20);
  return {
    timeline,
    day: {
      label: tomorrow ? 'Tomorrow' : 'Today',
      chandra: strength.chandra?.verdict, tara: strength.tara?.verdict,
      bestTime: next ? `${clock(next.start)} to ${clock(next.end)}` : null,
    },
  };
}

const TIMING_PHRASING_REGEX = /\b(when will|when do i|when does|when is the (right|best) time|how soon|how long until|will i (get|become|achieve|find|meet|have)|will my|will this|should i (leave|quit|change|switch))\b/i;

// "Rahu Kaal", "Yamaganda Kaal", "Gulika Kaal", "Abhijit Muhurat",
// "Choghadiya", "Shubh Muhurat" and "Panchang" are real DAILY TIMING
// PERIODS computed from the user's actual birth location (see
// astrology/panchang.ts and describePanchangTimingsForPrompt) - a question
// about them is always a real-chart-grounded question, regardless of
// whether it happens to contain "my"/"I" or a when-will phrasing. Module-
// level (not just-in-time inside one function) so both the glossary
// short-circuit guard AND isChartTopicQuestion below share one definition.
const PANCHANG_TIMING_REGEX = /\b(rahu|yamagand\w*|gulika)\s*kaal\b|\babhijit\s*muhurat\b|\bchoghadiya\b|\bshubh\s*muhurat\b|\bpanchang\b/i;

/** Which SPECIFIC Panchang period the user actually named, so the model can
 * be told to answer that one FIRST and directly, instead of free-styling
 * through every period it was given context on (the exact complaint this
 * fixes: asked about Rahu Kaal specifically, got Yamaganda/Gulika/Abhijit
 * AND an unrelated Moon-phase aside before/alongside the real answer). */
function namedPanchangPeriod(message: string): string | null {
  if (/\brahu\s*kaal\b/i.test(message)) return 'Rahu Kaal';
  if (/\byamagand\w*\s*kaal\b/i.test(message)) return 'Yamaganda Kaal';
  if (/\bgulika\s*kaal\b/i.test(message)) return 'Gulika Kaal';
  if (/\babhijit\s*muhurat\b/i.test(message)) return 'Abhijit Muhurat';
  if (/\bchoghadiya\b/i.test(message)) return 'the current Choghadiya period';
  if (/\bshubh\s*muhurat\b/i.test(message)) return 'Shubh Muhurat';
  return null;
}

/**
 * Broader than TIMING_PHRASING_REGEX: also catches a DESCRIPTIVE question
 * about a real chart-grounded life topic that isn't phrased as "when will"
 * at all - e.g. "tell me about my life partner", "what does my chart say
 * about my career". Without this, a question like that got zero real chart/
 * dasha data attached (gated behind the narrower timing-phrasing regex) and
 * fell back to an unhelpful "I don't have specific details" non-answer -
 * unacceptable for a paid, per-question feature. Any question combining a
 * personal reference ("my"/"i") with a real life-topic keyword should get
 * the real chart data, whether or not it explicitly asks "when."
 */
function isChartTopicQuestion(message: string): boolean {
  if (TIMING_PHRASING_REGEX.test(message)) return true;
  if (PANCHANG_TIMING_REGEX.test(message)) return true;
  const hasPersonalReference = /\b(my|i)\b/i.test(message);
  const topicKeywords = /\b(partner|marriage|married|spouse|wife|husband|love|relationship|career|job|profession|promot\w*|business|money|financ\w*|wealth\w*|income|success)\b/i;
  return hasPersonalReference && topicKeywords.test(message);
}

function topicTagFromMessage(message: string): string {
  if (/\b(marry|married|marriage|wedding)\b/i.test(message)) return 'marriage';
  if (/\b(love|relationship|boyfriend|girlfriend|partner|crush|ex\b|breakup|dating)\b/i.test(message)) return 'love/relationship';
  if (/\b(business|startup|venture|company)\b/i.test(message)) return 'business';
  if (/\b(jobs?|promot\w*|career\w*|work\w*|profession\w*)\b/i.test(message)) return 'career/job';
  if (/\b(money|financ\w*|rich|wealth\w*|income|salary)\b/i.test(message)) return 'money/finance';
  if (/\b(exam|study|education|college|degree|admission)\b/i.test(message)) return 'education/exam';
  return 'general success/outcome';
}

/**
 * Distinguishes related-but-different sub-outcomes within the same topic
 * bucket, so "when will I be financially stable" and "when will I get
 * money" don't get the exact same undifferentiated answer - each maps to a
 * different real-life stage, and the model is told explicitly which one
 * this question actually asked about.
 */
function subOutcomeInstructionFor(topicTag: string | null, message: string): string | null {
  const text = message.toLowerCase();
  if (topicTag === 'money/finance') {
    if (/\bstable|stability|secure|security\b/.test(text)) {
      return `The user specifically asked about LASTING FINANCIAL STABILITY, not a quick windfall - this means a ` +
        `period of sustained, consistent income/security over time, which is usually a LATER or LONGER stage than ` +
        `an initial opportunity window. Distinguish: (a) the nearer-term period that may bring a first opportunity ` +
        `or improvement, from (b) the period most associated with it becoming consistent/stable. Lead with ` +
        `whichever of these the data below most strongly supports, and name it as "opportunity" or "stability" ` +
        `explicitly so the user knows which one you mean.`;
    }
    if (/\bincome|earn|salary|raise\b/.test(text)) {
      return `The user is asking about income increasing, not long-term wealth or stability - focus on the nearest ` +
        `real period associated with earning opportunity/growth, not a distant multi-year stability period.`;
    }
    return `The user is asking generally about money/wealth - distinguish a nearer-term opportunity window from a ` +
      `longer-term accumulation/stability period if the data below supports both, and say which one you're citing.`;
  }
  if (topicTag === 'career/job') {
    if (/\bpromot/.test(text)) return `The user asked specifically about a PROMOTION (advancement in an existing role), not getting a new job - focus on recognition/advancement-relevant periods.`;
    if (/\bjob\b/.test(text)) return `The user asked about GETTING a job (a new position), not general career growth or promotion - focus on opportunity/opening-relevant periods, not long-term career stability.`;
    return `The user asked about career growth/stability generally - distinguish an opportunity window from a longer consolidation period if the data supports both.`;
  }
  if (topicTag === 'marriage') {
    return `The user asked specifically about MARRIAGE, not just meeting someone or dating - if the data below more ` +
      `clearly supports an earlier "meeting/relationship" theme than a "commitment/marriage" theme, say so honestly ` +
      `rather than conflating the two.`;
  }
  if (topicTag === 'love/relationship' && /\bmeet\b/.test(text)) {
    return `The user asked about MEETING someone, not marriage or long-term commitment - focus on a nearer-term ` +
      `period relevant to new connections, not a distant marriage-specific window.`;
  }
  if (topicTag === 'business') {
    if (/\bprofit|succeed|success\b/.test(text)) {
      return `The user asked whether the business will become PROFITABLE/successful, not just when to start it - ` +
        `focus on gains/growth-relevant periods, distinguishing an initial-traction stage from sustained profitability.`;
    }
    return `Distinguish launching/starting a business from it becoming profitable/successful if the data supports different periods for each.`;
  }
  return null;
}

const GENERIC_PREDICTION_FOLLOW_UPS = [
  'When will I get married?',
  'When will I be financially stable?',
  'When will I achieve success in my career?',
  'Will I find love this year?',
];

function defaultFollowUps(feature: AssistantFeature | null, data: UserFeatureData, lastMessage?: string): string[] {
  const out: string[] = [];
  if (feature === 'tarot' && data.tarot) out.push('What does my latest card mean?');
  if (feature === 'tarot' && data.tarotRecent.length >= 2) out.push('Compare my last two readings');
  if (feature === 'astrology' && data.astrology.profile) out.push("What's my moon sign?");
  if (feature === 'gemstone' && data.gemstone) out.push('Why was this gemstone recommended?');
  if (feature === 'vastu' && data.vastu) out.push('Which rooms in my property need attention?');
  if (feature === 'palm' && data.palm) out.push('What does my heart line suggest?');
  if (feature === 'palm' && data.palmRecent.length >= 2) out.push('Compare my last two palm readings');
  // Always pad up to a few chips, regardless of whether a feature-specific
  // one already matched - stopping at just one feature-specific question
  // (e.g. only "What's my moon sign?" for 'astrology') left the user with a
  // single narrow chip instead of a real set of things to ask next.
  const askedLower = (lastMessage ?? '').toLowerCase();
  for (const q of GENERIC_PREDICTION_FOLLOW_UPS) {
    if (out.length >= 3) break;
    const alreadyPresent = out.some((existing) => existing.toLowerCase() === q.toLowerCase());
    const alreadyAsked = askedLower.includes(q.toLowerCase().replace(/[?.]$/, ''));
    if (!alreadyPresent && !alreadyAsked) out.push(q);
  }
  if (out.length === 0) out.push('What can you help me with?');
  return out;
}

/**
 * Shared general-knowledge answer path for tarot/gemstone/vastu/palm,
 * mirroring the astrology knowledge-base branch in buildAssistantReply
 * below: a conceptual question ("what is the Fool card", "what is the
 * heart line") is answered from real, typed reference content, grounded
 * with the same "use ONLY this content, never invent" instruction, rather
 * than requiring a personal reading/profile/report to exist first.
 */
async function answerFromReferenceContent(opts: {
  aiProvider: AiProvider;
  config: AssistantConfig;
  history: AssistantMessage[];
  message: string;
  feature: AssistantFeature;
  data: UserFeatureData;
  onStage?: OnStage;
  knowledgeBlock: string;
  fallbackText: string;
  stageLabel: string;
  intentDetectionMs: number;
  dataRetrievalMs: number;
  t0: number;
}): Promise<AssistantReplyResult> {
  const {
    aiProvider, config, history, message, feature, data, onStage,
    knowledgeBlock, fallbackText, stageLabel, intentDetectionMs, dataRetrievalMs, t0,
  } = opts;

  onStage?.({ key: 'data', label: stageLabel });
  const systemPrompt = buildAssistantSystemPrompt(config);
  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6).map((m) => ({ role: m.role, content: m.content } as const)),
    {
      role: 'user',
      content:
        `Answer the user's general knowledge question using ONLY the real traditional reference content below - ` +
        `do not invent, add, or imply any claim beyond it. Keep the tone traditional/symbolic, never a guaranteed ` +
        `prediction, and never present this as the user's own personal reading unless their real data is also given.\n\n` +
        `=== REAL REFERENCE CONTENT - the only facts you may reference ===\n${knowledgeBlock}\n=== END REFERENCE CONTENT ===\n\n` +
        `User question: ${message}`,
    },
  ];

  onStage?.({ key: 'generation', label: 'Writing your answer...' });
  const generationStart = Date.now();
  let reply: string;
  let success = true;
  try {
    reply = await aiProvider.complete(messages, generationOptionsForMode('fast'));
    if (!reply.trim()) reply = fallbackText;
  } catch {
    success = isAiDisabled(aiProvider);
    reply = fallbackText; // honest static fallback: the real reference content itself, never fabricated
  }
  const generationMs = Date.now() - generationStart;

  return {
    reply,
    detectedFeature: feature,
    premiumCard: null,
    suggestedFollowUps: defaultFollowUps(feature, data, message),
    estimatedInputTokens: estimateTokens(systemPrompt + knowledgeBlock + message),
    estimatedOutputTokens: estimateTokens(reply),
    success,
    mode: 'fast',
    timings: { intentDetectionMs, dataRetrievalMs, generationMs, totalMs: Date.now() - t0 },
  };
}

/**
 * Core entitlement-aware response assembly. Never generates locked premium
 * content inline - when a premium upsell applies, the free portion is
 * answered from real data and a structured premiumCard is attached pointing
 * at the real existing premium endpoint/screen; the model is never asked to
 * produce the premium content itself.
 */
export async function buildAssistantReply(
  userId: string,
  message: string,
  history: AssistantMessage[],
  aiProvider: AiProvider,
  config: AssistantConfig,
  screenContext?: AssistantFeature,
  onStage?: OnStage,
  onChunk?: (text: string) => void,
  options: { aiEnabled?: boolean; fastOnly?: boolean; noAiNote?: string } = {},
): Promise<AssistantReplyResult> {
  const t0 = Date.now();
  // Free accounts get the same assistant but with NO AI call: every answer is built from the user's stored data and the
  // built-in reference content. The wrapped provider refuses to run, so each AI call site takes its existing
  // non-AI fallback path, and nothing is ever spent.
  const aiEnabled = options.aiEnabled !== false;
  if (!aiEnabled) aiProvider = NO_AI_PROVIDER;
  const freeNote = options.noAiNote ?? DEFAULT_FREE_NOTE;
  if (containsCrisisLanguage(message)) {
    return {
      reply: CRISIS_RESPONSE,
      detectedFeature: null,
      premiumCard: null,
      suggestedFollowUps: [],
      estimatedInputTokens: estimateTokens(message),
      estimatedOutputTokens: estimateTokens(CRISIS_RESPONSE),
      success: true,
      mode: null,
      timings: { totalMs: Date.now() - t0 },
    };
  }

  if (!aiEnabled) {
    message = normalizeQuestion(message);
    const direct = chartAnswer(message, retrieveUserDataForFeature('astrology', userId).astrology.profile);
    if (direct) {
      const reply = direct + (options.noAiNote ?? '');
      return {
        reply, detectedFeature: null, premiumCard: null, suggestedFollowUps: ['When will I get a job?', 'How will my day go today?'],
        estimatedInputTokens: estimateTokens(message), estimatedOutputTokens: estimateTokens(reply),
        success: true, mode: null, timings: { totalMs: Date.now() - t0 },
      };
    }
  }

  const notImplemented = mentionsUnimplementedFeature(message);
  if (notImplemented) {
    const reply = `Palm Setu doesn't have a ${notImplemented} feature yet, so this isn't something I can look up for you - it isn't a premium limitation, it simply hasn't been built.`;
    return {
      reply,
      detectedFeature: null,
      premiumCard: null,
      suggestedFollowUps: ['What can you help me with?'],
      estimatedInputTokens: estimateTokens(message),
      estimatedOutputTokens: estimateTokens(reply),
      success: true,
      mode: null,
      timings: { totalMs: Date.now() - t0 },
    };
  }

  onStage?.({ key: 'intent', label: 'Understanding your question...' });

  const intentStart = Date.now();
  // Fast path: the free keyword heuristic is instant and handles the common
  // case. Only when it finds nothing AND there is no screenContext hint do
  // we fall back to a second AI call to classify - that fallback is a real
  // extra network round-trip (seconds, not ms), so screenContext is checked
  // first to skip it whenever the hint alone can resolve the feature. The
  // screen the user opened the assistant from never overrides an explicit
  // match in the message text, and it carries no user data, just a feature
  // name, so it cannot leak anything premium on its own.
  let feature: AssistantFeature = detectFeatureHeuristic(message);
  // General astrology knowledge questions ("what does the 7th house mean",
  // "tell me about Scorpio") often don't contain any of FEATURE_KEYWORDS'
  // astrology words, so the plain heuristic above would misclassify them as
  // 'unknown'. Checking both systems' knowledge-base topic names here (sign/
  // rashi, house/bhava, planet/graha, nakshatra, dasha, concept) closes that
  // gap without touching FEATURE_KEYWORDS itself.
  if (feature === 'unknown' && (detectAstrologyTopic(message, 'vedic') || detectAstrologyTopic(message, 'western'))) {
    feature = 'astrology';
  }
  // A generic future/prediction question ("when will I succeed", "will I
  // get married", "how will my day go") must stay 'unknown' and go through
  // the general small-talk branch's real dasha/Choghadiya timeline logic,
  // rather than being force-classified into one of the five reading
  // categories. Left unchecked, the AI classifier below reliably mis-picks
  // "astrology" for these (a plausible-sounding bucket for anything
  // fortune-related) since it is forced to choose one of exactly five
  // categories and has no real "generic prediction" option - that silently
  // routed this exact kind of question into the old feature-grounded
  // astrology pipeline, which has no timeline data at all. Checking this
  // cheaply and deterministically here also saves a real extra AI call for
  // the common case.
  // Only exclude "my" when it points at a SPECIFIC saved reading/artifact
  // ("my card", "my palm", "my chart") - "when will my career improve" is
  // still a generic prediction question, not a request to re-read an
  // existing report, and must not be excluded here.
  const referencesSpecificReading = /\bmy\b.*\b(card|tarot|palm|chart|gemstone|vastu|kundli|horoscope reading)\b/i.test(message);
  const genericPredictionQuestion = !referencesSpecificReading && /\b(when will|when do i|when does|when is the (right|best) time|how soon|how long until|will i (get|become|achieve|find|meet|have)|will my|should i (leave|quit|change|switch))\b/i.test(message);

  if (feature === 'unknown' && (genericPredictionQuestion || isDayQuestion(message))) {
    // leave as 'unknown' - do not let screenContext or the AI classifier override it
  } else if (feature === 'unknown' && screenContext && screenContext !== 'unknown') {
    feature = screenContext;
  } else if (feature === 'unknown') {
    try {
      feature = await detectFeature(message, aiProvider);
    } catch {
      feature = 'unknown'; // classification must never crash the chat
    }
  }
  const intentDetectionMs = Date.now() - intentStart;

  onStage?.({ key: 'retrieval', label: 'Gathering your data...' });
  // Feature-scoped lookup once the feature is known (the common case) -
  // avoids scanning all five in-memory stores when only one is relevant.
  const retrievalStart = Date.now();
  const data = retrieveUserDataForFeature(feature, userId);
  const dataRetrievalMs = Date.now() - retrievalStart;

  if (feature === 'unknown') {
    // No personal/private user data is involved here at all (nothing was
    // retrieved, nothing could be invented about the user's chart/cards/
    // etc), so it's safe to let the model respond naturally instead of
    // repeating one hardcoded paragraph verbatim - that static string used
    // to fire identically even for plain conversational replies like "okay"
    // or "thanks", which reads as a broken, looping bot rather than an
    // assistant actually listening. This still never fabricates feature
    // data; it only decides HOW to phrase "I don't have a specific feature
    // to look up yet" / "got it, let me know when you're ready" naturally.
    onStage?.({ key: 'generation', label: 'Writing your answer...' });
    const fallbackReply =
      `I couldn't answer that just now. Please try again, or ask me about your tarot, astrology, gemstone, vastu or palm readings.`;

    // Real wellness summary (mood/habits/challenges/goals/discovery themes,
    // never raw journal text) - included here, rather than as a sixth
    // AssistantFeature branch, so a question like "how have I been feeling
    // this month" gets a real, grounded answer without restructuring the
    // tarot/astrology/gemstone/vastu/palm intent-detection pipeline. See
    // dataRetrieval.ts's buildWellnessSummary for exactly what this is built
    // from and what it deliberately omits (raw journal content).
    const wellnessContext = data.wellness.hasAnyData
      ? `\n\nReal wellness data on file for this user (you may use this ONLY to answer wellness-related questions ` +
        `like mood/habits/journaling/goals - never invent anything beyond these facts, and never diagnose):\n` +
        `Recent mood check-ins (most recent first, mood label only): ${data.wellness.recentMoods.map((m) => `${m.localDate}: ${m.mood}`).join(', ') || 'none'}.\n` +
        `Recent discovery themes (what has been on their mind, last 14 days): ${data.wellness.recentDiscoveryThemes.join(', ') || 'none'}.\n` +
        `Active habits: ${data.wellness.activeHabitNames.join(', ') || 'none'}.\n` +
        `Active challenges: ${data.wellness.activeChallenges.map((c) => `${c.challengeId} (day ${c.currentDay})`).join(', ') || 'none'}.\n` +
        `Active goals: ${data.wellness.activeGoalTitles.join(', ') || 'none'}.\n` +
        `Journal entries in the last 30 days: ${data.wellness.journalEntryCountLast30Days} (count only - you do not have access to their content).`
      : '';

    const isDailyHoroscopeRequest = /\b(today'?s horoscope|horoscope for today|my horoscope today|what('?s| is) my horoscope|daily horoscope|what should i focus on today|focus on today)\b/i.test(message);
    const dayQuestion = !isDailyHoroscopeRequest && isDayQuestion(message);
    const isPredictionQuestion = !isDailyHoroscopeRequest && !dayQuestion && /\b(when will|when do i|when does|when is the (right|best) time|how soon|how long until|will i (get|become|achieve|find|meet|have)|will my|will this|will it work|should i (leave|quit|change|switch)|what('?s| is) my (biggest strength|future))\b/i.test(message);

    const astroProfile = data.astrology.profile;
    let choghadiyaContext = '';
    let dashaContext = '';
    if (astroProfile?.birthLatitude != null && astroProfile?.birthLongitude != null) {
      const choghadiya = describeChoghadiyaForPrompt(
        new Date(), astroProfile.birthLatitude, astroProfile.birthLongitude, astroProfile.timezone,
      );
      if (choghadiya) choghadiyaContext = `\n\n${choghadiya}`;
      // Rahu/Yamaganda/Gulika Kaal + Abhijit Muhurat - without this, the
      // model has no real data for these and correctly refuses rather than
      // inventing a time (see describePanchangTimingsForPrompt's own
      // comment) - this is the fix for that refusal, not a relaxed rule.
      const panchangTimings = describePanchangTimingsForPrompt(
        new Date(), astroProfile.birthLatitude, astroProfile.birthLongitude, astroProfile.timezone,
      );
      if (panchangTimings) choghadiyaContext += `\n\n${panchangTimings}`;

      // Full real D1 chart + house lords + real current transits, only when
      // an exact birth time is on file (houses/ascendant require it - never
      // computed from a guessed/default time). Falls back to dasha-only
      // (still real, just without house-based reasoning) otherwise.
      const predictiveCtx = dayQuestion ? null : buildPredictiveAstrologyContext({
        birthDate: astroProfile.birthDate, birthTime: astroProfile.birthTime, timezone: astroProfile.timezone,
        latitude: astroProfile.birthLatitude, longitude: astroProfile.birthLongitude,
        birthTimeKnown: astroProfile.natal.birthTimeKnown,
      });
      if (predictiveCtx) {
        dashaContext = `\n\n${describePredictiveContextForPrompt(predictiveCtx, message)}`;
      } else if (!dayQuestion) {
        const timeline = computeDashaTimeline(
          astroProfile.birthDate, astroProfile.birthTime, astroProfile.timezone,
          astroProfile.birthLatitude, astroProfile.birthLongitude,
        );
        if (timeline) {
          dashaContext = `\n\n${describeDashaTimelineForPrompt(timeline)}\n\n` +
            `Note: exact birth time is not on file for this user, so house/ascendant-based analysis is not reliable - ` +
            `do not claim house placements or an ascendant; stick to the dasha timeline above.`;
        }
      }
    }
    if (dayQuestion && astroProfile) {
      const when = /\btomorrow\b/i.test(message) ? new Date(Date.now() + 86_400_000) : new Date();
      dashaContext = `\n\nBorn ${astroProfile.birthDate}${astroProfile.birthTime ? ` at ${astroProfile.birthTime.slice(0, 5)}` : ' (time unknown)'}${astroProfile.birthPlace ? ` in ${astroProfile.birthPlace}` : ''}.\n` +
        describeDayForPrompt(
          { moonSign: astroProfile.natal.moonSignSidereal, nakshatra: astroProfile.natal.moonNakshatra }, when, astroProfile.timezone,
        );
    }

    const astroContext = astroProfile
      ? `\n\nThe user's real astrology details (use these to give astrology-flavoured, practical answers about their day, ` +
        `plans or feelings - e.g. a meeting, interview, trip or decision - while never guaranteeing an outcome): ` +
        `moon sign ${astroProfile.natal.moonSignSidereal ?? astroProfile.natal.moonSignTropical} (${astroProfile.preferredSystem} system)` +
        // Daily horoscope text is deliberately omitted for a prediction/timing
        // question - including it here is exactly what caused the model to
        // open every answer with "today's horoscope" regardless of what was
        // actually asked.
        `${!isPredictionQuestion && data.astrology.latestHoroscope ? `; today's horoscope (${data.astrology.latestHoroscope.localDate}): ${data.astrology.latestHoroscope.summary}` : ''}.` +
        choghadiyaContext + dashaContext
      : `\n\nThe user has no birth profile on file; for questions about their day or plans, answer practically and suggest ` +
        `adding their birth details for a more personal astrological view.`;

    const focusAreas = userIdentities.get(userId)?.focus ?? [];
    const focusContext = focusAreas.length
      ? `\n\nThe user told us they most want guidance on: ${focusAreas.join(', ')}. Lean towards these when it fits, without forcing them in.`
      : '';

    // Real historical-memory continuity for this general/prediction branch -
    // same cheap keyword/recency retrieval already used by the feature-
    // grounded branch below (memoryService.ts), just not feature-scoped
    // (null = search across all of the user's past readings/reports), so a
    // follow-up like "did things change since we last talked about my job"
    // has real continuity instead of starting fresh every message.
    const generalMemories = retrieveRelevantMemories(userId, message, null, 5);
    const memoryContext = generalMemories.length
      ? `\n\nReal historical records for this user (with their real dates) - you may reference these for continuity ` +
        `with past conversations, but never invent dates/facts beyond what is literally listed:\n` +
        generalMemories.map((m) => `- [${m.createdAt.slice(0, 10)}] ${m.summary}`).join('\n')
      : '';

    // Three distinct shapes of question land in this branch, and conflating
    // them is exactly what produced the reported bug: a specific "when will
    // I achieve success" question was getting answered with an unrelated
    // daily-horoscope opener. Each gets its own instruction below instead of
    // one instruction trying to cover all three. (isDailyHoroscopeRequest/
    // isPredictionQuestion are computed earlier, before astroContext, so
    // that block can also omit horoscope text for a prediction question.)
    const bannedPhrasesInstruction =
      `Never use these generic filler phrases or close variants of them: "good things are coming", "the stars only set ` +
      `the mood", "believe in yourself", "everything happens for a reason", "the universe has a plan", "stay positive", ` +
      `"in the future", "soon", "eventually", "later in life", "a favorable time is coming" - every one of these is a ` +
      `vague stand-in for a real date you actually have; use the real date instead. Every sentence should carry real, ` +
      `specific content - not atmosphere. Do NOT add a separate closing disclaimer beat like "this is a timing frame ` +
      `for planning, not a promise of a particular result" or "treat this as guidance, not a guarantee" or "a qualified ` +
      `advisor can look at your actual situation" - the user explicitly does not want this meta-commentary. Answer ` +
      `with direct confidence; only mention consulting a professional if the user is asking you to make an actual ` +
      `medical/legal/financial decision for them (not for an astrological timing question like this one).`;

    const plainLanguageInstruction =
      `PLAIN LANGUAGE IS MANDATORY: never assume the user knows astrology terminology. The first time you use a ` +
      `technical term in this reply - mahadasha, antardasha, pratyantardasha, a house number, a house lord, nakshatra, ` +
      `transit, yoga, ascendant/Lagna - immediately explain what it means in one plain clause, the way you'd explain ` +
      `it to someone who has never studied astrology. Never just name a house number on its own; say what it relates ` +
      `to (e.g. "your 10th house, which relates to career and public reputation" not just "house 10"). Do this inline, ` +
      `naturally, not as a separate glossary.`;

    const topicTag = isPredictionQuestion ? topicTagFromMessage(message) : null;
    const subOutcomeInstruction = isPredictionQuestion ? subOutcomeInstructionFor(topicTag, message) : null;

    const predictionInstruction = isPredictionQuestion
      ? `\n\nThe user is asking a SPECIFIC PREDICTION/TIMING question about ${topicTag}, not a request for today's horoscope - do NOT open ` +
        `with "today's horoscope" or lead with moon sign/nakshatra as an opener.\n` +
        (subOutcomeInstruction ? `SUB-OUTCOME: ${subOutcomeInstruction}\n` : '') +
        `Structure the answer naturally in this ` +
        `order, without printing these labels as headings:\n` +
        `A. HEADLINE ANSWER - THIS MUST BE ITS OWN SEPARATE SHORT MESSAGE, 1 SENTENCE ONLY, separated by a blank line ` +
        `from everything that follows: state ONLY the one clear PRIMARY timeframe (the real month/year/date-range ` +
        `most relevant to the specific sub-outcome above) and whether it is CURRENTLY ACTIVE, UPCOMING, or the ` +
        `closest real window - nothing else, no reasoning, no planet names, no explanation yet. The user wants the ` +
        `exact answer up front, by itself, before any unpacking. Example shape only (not real content): "Your ` +
        `strongest window is June to August 2027, and it's not yet active." or "This is already active now, running ` +
        `through March 2027."\n` +
        `B. DIRECT ANSWER TO THE QUESTION (2-4 sentences, its own beat): now answer the actual question itself ` +
        `straightaway - e.g. for "will I get a government job" say plainly whether the chart shows supportive ` +
        `indications for service/government-type work, not just "a period is approaching." Only mention a second ` +
        `period here if it represents a genuinely different, useful stage (e.g. "opportunity now, stability later") - ` +
        `never list three or four dates side by side without explaining what each one specifically represents.\n` +
        `C. WHY ASTROLOGICALLY: explain the relevant real factors in PLAIN LANGUAGE (see rule below) - what the ` +
        `current dasha/antardasha lord and any relevant real house traditionally represent, using ONLY the real data ` +
        `given below, never inventing a planet, house, or date beyond it.\n` +
        `D. WHAT THIS MEANS IN REAL LIFE: translate the astrology into practical meaning specific to ${topicTag} - ` +
        `e.g. interviews, applications, meeting someone, financial opportunity - never confusing a theme with a ` +
        `guaranteed event.\n` +
        `E. PRACTICAL ADVICE: 2-3 specific, genuinely relevant suggestions for their actual question.\n` +
        `F. OPTIONAL FOLLOW-UP: end with ONE useful, specific follow-up question ONLY if there's a genuinely relevant ` +
        `next thing to explore (e.g. a different real period that's also relevant) - do NOT end every reply with a ` +
        `generic "want me to go deeper?" offer; it's fine to just end on the advice when there's nothing specific to add.\n` +
        `${plainLanguageInstruction}\n` +
        `FORMATTING: prefer ONE coherent response - a few short paragraphs is fine, but do not fragment the same fact ` +
        `across multiple disconnected beats (e.g. the date in one paragraph, then the same date restated in another). ` +
        `State each real date/window ONCE. If the dasha data below marks a period CURRENTLY ACTIVE, say so plainly ` +
        `rather than presenting it as upcoming, and mention the next real FUTURE window only if it genuinely adds ` +
        `value - don't list every period you were given.\n` +
        `Use confident, specific astrological framing ("your calculated chart points toward...", "this period is ` +
        `traditionally associated with...") rather than vague hedging, while still never claiming a guaranteed outcome. ` +
        `${bannedPhrasesInstruction} Aim for roughly 150-350 words total for this kind of question - enough room for ` +
        `real interpretation, not padding.`
      : '';

    const smallTalkMessages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
      {
        role: 'system',
        content:
          `${buildAssistantSystemPrompt(config)}\n\n` +
          `The user's last message did not point to one specific Palm Setu reading (tarot, astrology, gemstone, ` +
          `vastu, or palm). Answer it helpfully and directly like a knowledgeable, friendly general assistant: ` +
          `general knowledge, advice, explanations, writing, planning, small talk, and wellness questions are all ` +
          `fine - do not refuse a topic just because it is outside astrology or palmistry. Give a complete, useful ` +
          `answer, and vary your phrasing from earlier replies. ` +
          `Wellness questions should use the real wellness data below when it is given. If the question is really ` +
          `about the user's OWN tarot cards, chart, gemstone, vastu or palm reading, ask which one they mean ` +
          `rather than guessing. Never invent personal chart data, card draws, palm features or details about the ` +
          `user that are not explicitly given to you, and keep to the safety rules above (no medical, legal or ` +
          `financial authority, no guarantees about the future). For questions about how something will go (a meeting, ` +
          `interview, date, exam, trip), answer in an astrology-informed, encouraging and practical way: give a specific, ` +
          `concrete take rather than a vague "it depends," make clear it is guidance rather than a prediction, and keep it ` +
          `brief. If a Choghadiya time-window schedule is given below and the user mentioned (or you can infer) a specific ` +
          `clock time, say whether that time falls in a favorable or unfavorable window, and if unfavorable, name the ` +
          `nearest real favorable window from that schedule as a better alternative - never invent a time window that ` +
          `isn't listed there.${predictionInstruction}${astroContext}${focusContext}${wellnessContext}${memoryContext}`,
      },
      ...history.slice(-6).map((m) => ({ role: m.role, content: m.content } as const)),
    ];

    const smallTalkMode = classifyMode(message, false);
    const smallTalkGenOptions = isPredictionQuestion
      ? generationOptionsForMode('deep_analysis')
      : generationOptionsForMode(smallTalkMode);

    let reply = fallbackReply;
    let success = true;
    const generationStart = Date.now();
    try {
      reply = await aiProvider.complete(smallTalkMessages, smallTalkGenOptions);
      if (!reply.trim()) reply = fallbackReply;
    } catch {
      success = isAiDisabled(aiProvider); // a real AI failure must not count as an answered (charged) question
      reply = isAiDisabled(aiProvider)
        ? answerWithoutAi(message, {
            moonSign: astroProfile ? (astroProfile.natal.moonSignSidereal ?? astroProfile.natal.moonSignTropical) : null,
            horoscopeSummary: data.astrology.latestHoroscope?.summary ?? null,
            focus: focusAreas,
            ...offlineAstrology(message, astroProfile),
          }) + (options.noAiNote ?? '')
        : fallbackReply; // honest static fallback, never a fabricated answer
    }
    const generationMs = Date.now() - generationStart;

    return {
      reply,
      detectedFeature: null,
      premiumCard: null,
      suggestedFollowUps: defaultFollowUps(null, data, message),
      estimatedInputTokens: estimateTokens(message),
      estimatedOutputTokens: estimateTokens(reply),
      success,
      mode: 'fast',
      timings: { intentDetectionMs, dataRetrievalMs, generationMs, totalMs: Date.now() - t0 },
    };
  }

  // General astrology knowledge questions (sign/rashi, house/bhava, planet/
  // graha, nakshatra, dasha, or core-concept meaning) are answered from the
  // real, researched, typed astrology knowledge base (see
  // astrology/knowledgeBase/) rather than requiring a birth profile on file
  // - "what does the 7th house mean" is a real question even for a user who
  // has never generated a chart. System-aware: a Vedic-preference user asking
  // about a sign gets Rashi-framed content, a Western-preference user gets
  // tropical-sign-framed content, and the two are never mixed into one
  // answer unless the user's message itself asks for a comparison.
  // "What is MY moon sign" / "what's my rising sign" are personal-chart
  // questions about this specific user's real computed placements - those
  // must keep going through the existing real-chart-data flow below (with
  // its full streaming support), never the generic knowledge-base lookup,
  // since a bare word like "moon" would otherwise also match the Moon
  // graha/planet knowledge entry and silently short-circuit a personal
  // question into a generic one.
  const isPersonalChartQuestion = /\bmy\b/.test(message.toLowerCase());
  // "Rahu Kaal", "Yamaganda Kaal", "Gulika Kaal", "Abhijit Muhurat",
  // "Choghadiya", "Shubh Muhurat" and "Panchang" are real DAILY TIMING
  // PERIODS computed from the user's actual birth location (see
  // astrology/panchang.ts and describePanchangTimingsForPrompt below) -
  // never the static planet/sign glossary. Without this guard, a question
  // like "what should I avoid during Rahu Kaal today" matched the "Rahu"
  // GRAHA glossary entry below (a bare keyword match on "rahu"), which
  // answers ONLY from the static planet-meaning reference and explicitly
  // forbids the model from adding anything beyond it - so it could never
  // use the real computed Panchang timing data injected further down in
  // this function, and correctly-but-uselessly said it had no reference
  // material for "today's window", even though that real data exists and
  // is injected a few hundred lines down. This guard routes these
  // questions around the glossary short-circuit so they reach that real,
  // grounded branch instead.
  const isPanchangTimingQuestion = PANCHANG_TIMING_REGEX.test(message);
  if (feature === 'astrology' && !isPersonalChartQuestion && !isPanchangTimingQuestion) {
    const text = message.toLowerCase();
    const mentionsVedic = /\bvedic\b/.test(text);
    const mentionsWestern = /\bwestern\b/.test(text);
    const wantsComparison = (mentionsVedic && mentionsWestern) || /\bcompar/.test(text);
    const profileSystem = data.astrology.profile?.preferredSystem ?? null;

    // Default to Western framing only when the user genuinely gave us no
    // signal at all (no explicit system mention, no birth profile on file) -
    // a reasonable, clearly-labeled default for a generic knowledge
    // question, never presented as tied to a specific user's real chart.
    const resolvedSystem: 'vedic' | 'western' | null = wantsComparison
      ? null
      : mentionsVedic ? 'vedic'
      : mentionsWestern ? 'western'
      : profileSystem ?? 'western';

    if (!wantsComparison && resolvedSystem) {
      const topic = detectAstrologyTopic(message, resolvedSystem);
      const entry = topic ? getAstrologyKnowledge(topic, resolvedSystem) : undefined;
      if (entry) {
        onStage?.({ key: 'data', label: 'Consulting traditional astrology reference...' });
        const knowledgeBlock =
          `Traditional ${resolvedSystem === 'vedic' ? 'Vedic' : 'Western'} astrology reference entry for "${entry.name}" ` +
          `(category: ${entry.category}):\nSummary: ${entry.summary}\nDetailed: ${entry.detailed}\n` +
          (entry.rulingPlanet ? `Ruling planet: ${entry.rulingPlanet}\n` : '') +
          (entry.element ? `Element: ${entry.element}\n` : '') +
          (entry.modality ? `Modality: ${entry.modality}\n` : '') +
          (entry.traits && entry.traits.length ? `Traits: ${entry.traits.join(', ')}\n` : '') +
          `Limitations/what this does NOT mean: ${entry.limitations}`;

        const systemPrompt = buildAssistantSystemPrompt(config);
        const knowledgeMessages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
          { role: 'system', content: systemPrompt },
          ...history.slice(-6).map((m) => ({ role: m.role, content: m.content } as const)),
          {
            role: 'user',
            content:
              `Answer the user's astrology knowledge question using ONLY the real traditional reference content below - ` +
              `do not invent, add, or imply any claim beyond it. Stay entirely within the ${resolvedSystem === 'vedic' ? 'Vedic' : 'Western'} ` +
              `tradition's framing and do not mix in the other system's terminology unless the user explicitly asked for a comparison. ` +
              `Keep the tone traditional/symbolic, never a guaranteed prediction.\n\n` +
              `=== REAL TRADITIONAL REFERENCE CONTENT - the only facts you may reference ===\n${knowledgeBlock}\n=== END REFERENCE CONTENT ===\n\n` +
              `User question: ${message}`,
          },
        ];

        onStage?.({ key: 'generation', label: 'Writing your answer...' });
        const generationStart = Date.now();
        let reply: string;
        let success = true;
        try {
          reply = await aiProvider.complete(knowledgeMessages, generationOptionsForMode('fast'));
          if (!reply.trim()) reply = entry.detailed;
        } catch {
          success = isAiDisabled(aiProvider);
          reply = entry.detailed; // honest static fallback: the real reference content itself, never fabricated
        }
        const generationMs = Date.now() - generationStart;

        return {
          reply,
          detectedFeature: feature,
          premiumCard: null,
          suggestedFollowUps: defaultFollowUps(feature, data, message),
          estimatedInputTokens: estimateTokens(systemPrompt + knowledgeBlock + message),
          estimatedOutputTokens: estimateTokens(reply),
          success,
          mode: 'fast',
          timings: { intentDetectionMs, dataRetrievalMs, generationMs, totalMs: Date.now() - t0 },
        };
      }
    }
    // No topic recognized in the knowledge base (or the user asked for a
    // cross-system comparison, which this pass deliberately keeps out of
    // scope) - fall through to the normal chart-data-based astrology flow
    // below, which requires a birth profile on file. This is the honest
    // "not grounded in specific reference content" fallback: the reply will
    // either come from the user's real chart data, or (if that is also
    // missing) the normal noDataMessage below.
  }

  // General tarot/gemstone/vastu/palm knowledge questions (card meaning,
  // gemstone tradition, direction meaning, palm line/feature meaning) are
  // answered from real reference content the same way astrology's is
  // above - "what is the Fool card" or "what is the heart line" are real
  // questions even for a user with no reading/profile/report on file yet.
  // Same "my"-guard as astrology: a personal question ("what does my
  // latest card mean") must keep going through the real-reading flow below,
  // never get short-circuited into a generic lookup.
  if (!isPersonalChartQuestion) {
    if (feature === 'tarot') {
      const card = detectTarotCard(message);
      if (card) {
        const knowledgeBlock =
          `Tarot reference for "${card.name}" (${card.arcana} arcana${card.suit ? `, suit of ${card.suit}` : ''}):\n` +
          `Upright keywords: ${card.uprightKeywords.join(', ')}\nReversed keywords: ${card.reversedKeywords.join(', ')}\n` +
          `General meaning: ${card.general}\nSymbolism: ${card.symbolism}\nReflection prompt: ${card.reflectionPrompt}`;
        return answerFromReferenceContent({
          aiProvider, config, history, message, feature, data, onStage,
          knowledgeBlock, fallbackText: card.general, stageLabel: 'Consulting the tarot catalogue...',
          intentDetectionMs, dataRetrievalMs, t0,
        });
      }
    }

    if (feature === 'gemstone') {
      const planet = detectGemstonePlanet(message);
      if (planet) {
        const g = buildGemstoneDefinition(planet);
        const knowledgeBlock =
          `Traditional gemstone reference for ${g.nameEnglish} (${g.nameHindi}), associated with ${planet}:\n` +
          `Traditional day to wear: ${g.traditionalDay}\nTraditional finger: ${g.traditionalFinger}\n` +
          `Traditional metal: ${g.traditionalMetal}\nCustomary practice: ${g.customaryPractice}\n` +
          `Alternative stone: ${g.alternativeName} (never astrologically equivalent to the primary stone).\n` +
          `Limitations: this is a traditional astrological association only, never a medical, financial, or guaranteed-outcome claim.`;
        return answerFromReferenceContent({
          aiProvider, config, history, message, feature, data, onStage,
          knowledgeBlock, fallbackText: g.customaryPractice, stageLabel: 'Consulting gemstone tradition...',
          intentDetectionMs, dataRetrievalMs, t0,
        });
      }
    }

    if (feature === 'vastu') {
      const direction = detectVastuDirection(message);
      if (direction) {
        const entry = getDirectionEntry(direction);
        const knowledgeBlock =
          `Traditional Vastu reference for the ${entry.label} direction${entry.sanskritName ? ` (${entry.sanskritName})` : ''}:\n` +
          `Traditional association: ${entry.traditionalAssociation}\nRecommendations: ${entry.recommendations.join('; ')}\n` +
          `Best for home: ${entry.bestForHome.join(', ') || 'none specifically documented'}\n` +
          `Best for work: ${entry.bestForWork.join(', ') || 'none specifically documented'}\n` +
          `Limitations: ${entry.limitations}\nSource: ${entry.sourceReference}`;
        return answerFromReferenceContent({
          aiProvider, config, history, message, feature, data, onStage,
          knowledgeBlock, fallbackText: entry.traditionalAssociation, stageLabel: 'Consulting Vastu reference...',
          intentDetectionMs, dataRetrievalMs, t0,
        });
      }
    }

    if (feature === 'palm') {
      const category = detectPalmCategory(message);
      if (category) {
        // No single "general" entry per category exists in this knowledge
        // base (only per-variation ones, e.g. "heart-line-long",
        // "heart-line-short") - picking just one variation and presenting
        // it as THE definition would misrepresent the real content. Instead,
        // a handful of real variations are summarized together, honestly
        // framed as "this is one of several forms, here is what a few of
        // them traditionally mean" rather than a single verdict.
        const entries = getKnowledgeEntriesByCategory(category).slice(0, 4);
        if (entries.length > 0) {
          const knowledgeBlock =
            `Traditional palmistry reference for this feature - it can appear in different forms, each with its own ` +
            `traditional meaning (the user's own palm reading would show which form actually applies to them):\n` +
            entries.map((e) => `- ${e.featureName}: ${e.traditionalMeaning}`).join('\n') +
            `\nLimitations: ${entries[0].limitations}`;
          return answerFromReferenceContent({
            aiProvider, config, history, message, feature, data, onStage,
            knowledgeBlock, fallbackText: entries[0].traditionalMeaning, stageLabel: 'Consulting palmistry reference...',
            intentDetectionMs, dataRetrievalMs, t0,
          });
        }
      }
    }
  }

  if (!hasDataFor(feature, data)) {
    const reply = noDataMessage(feature, config);
    return {
      reply,
      detectedFeature: feature,
      premiumCard: null,
      suggestedFollowUps: defaultFollowUps(feature, data, message),
      estimatedInputTokens: estimateTokens(message),
      estimatedOutputTokens: estimateTokens(reply),
      success: true,
      mode: null,
      timings: { intentDetectionMs, dataRetrievalMs, totalMs: Date.now() - t0 },
    };
  }

  // Real data for this feature genuinely exists at this point (hasDataFor
  // passed above), so it is now safe to show a feature-specific stage label.
  onStage?.({ key: 'data', label: dataStageLabel(feature) });

  const entitlement = evaluateEntitlement(userId, feature, data, config.premiumRecommendationCopy);
  onStage?.({ key: 'entitlement', label: 'Checking your plan...' });

  // Lightweight rule-based mode classification - no extra AI call, see
  // modeClassifier.ts. This only tunes reasoning budget/output length for
  // the reply that is about to be generated below; it never changes what
  // data is shown or bypasses the entitlement check above.
  const mode = options.fastOnly ? 'fast' : classifyMode(message, entitlement.hasPremiumUpsell);
  const generationOptions = generationOptionsForMode(mode);

  const freeDataSummary = describeFreeData(feature, data);
  const systemPrompt = buildAssistantSystemPrompt(config);

  // Same real dasha/Choghadiya timeline injection as the 'unknown'/small-talk
  // branch above, applied here too - a question phrased with "my" (e.g.
  // "when will my career improve") is a genuine timing question that still
  // reaches this feature-grounded branch (via detectFeature/screenContext),
  // and previously got NO timeline data at all here, producing the exact
  // "I don't have a specific timeline" non-answer this was built to fix.
  const isTimingQuestion = TIMING_PHRASING_REGEX.test(message);
  const isChartTopic = isChartTopicQuestion(message);
  let timingBlock = '';
  if (feature === 'astrology' && isChartTopic) {
    const astroProfile = data.astrology.profile;
    if (astroProfile?.birthLatitude != null && astroProfile?.birthLongitude != null) {
      const predictiveCtx = buildPredictiveAstrologyContext({
        birthDate: astroProfile.birthDate, birthTime: astroProfile.birthTime, timezone: astroProfile.timezone,
        latitude: astroProfile.birthLatitude, longitude: astroProfile.birthLongitude,
        birthTimeKnown: astroProfile.natal.birthTimeKnown,
      });
      if (predictiveCtx) {
        timingBlock += `\n\n${describePredictiveContextForPrompt(predictiveCtx, message)}`;
      } else {
        const timeline = computeDashaTimeline(
          astroProfile.birthDate, astroProfile.birthTime, astroProfile.timezone,
          astroProfile.birthLatitude, astroProfile.birthLongitude,
        );
        if (timeline) {
          timingBlock += `\n\n${describeDashaTimelineForPrompt(timeline)}\n\n` +
            `Note: exact birth time is not on file for this user, so house/ascendant-based analysis is not reliable - ` +
            `do not claim house placements or an ascendant; stick to the dasha timeline above.`;
        }
      }
      const choghadiya = describeChoghadiyaForPrompt(new Date(), astroProfile.birthLatitude, astroProfile.birthLongitude, astroProfile.timezone);
      if (choghadiya) timingBlock += `\n\n${choghadiya}`;
      const panchangTimings = describePanchangTimingsForPrompt(new Date(), astroProfile.birthLatitude, astroProfile.birthLongitude, astroProfile.timezone);
      if (panchangTimings) timingBlock += `\n\n${panchangTimings}`;
    }
  }

  // Historical memory retrieval (Priority 3): cheap SQL keyword/feature/
  // recency ranking, never a second AI call, never raw report content - see
  // memoryService.ts. Premium-safety is enforced at write time (every
  // summary saved there is already free-tier-safe, the same facts
  // describeFreeData() above would show a free user), so no separate
  // current-entitlement re-check is needed on the read path here.
  const memories = retrieveRelevantMemories(userId, message, feature, 5);
  const historicalMemorySummary = memories.length
    ? memories.map((m) => `- [${m.createdAt.slice(0, 10)}] ${m.summary}`).join('\n')
    : null;

  const contextualInstruction = entitlement.hasPremiumUpsell
    ? mode === 'premium_report'
      ? 'Answer fully using ONLY the free data given below, and clearly point the user to the specific premium report/feature that unlocks the rest - a separate premium card will also be shown, so do not try to replicate or preview that premium content yourself.'
      : 'Answer fully using ONLY the free data given below. Do not generate or imply the deeper premium-only content - a separate premium card will be shown to the user, so do not try to replicate or preview that premium content yourself.'
    : mode === 'deep_analysis'
      ? 'The user wants a more thorough, detailed answer. Answer fully using ONLY the data given below, going deeper into the implications of that data than a one-line answer would, while still never inventing facts beyond it.'
      : 'Answer fully using ONLY the data given below.';

  const promptMessages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-6).map((m) => ({ role: m.role, content: m.content } as const)),
    {
      role: 'user',
      content:
        `${contextualInstruction}\n\n` +
        `=== REAL USER DATA (${feature}) - the only facts you may reference ===\n${freeDataSummary}${timingBlock}\n=== END REAL USER DATA ===\n\n` +
        (isChartTopic && timingBlock
          ? (namedPanchangPeriod(message)
              ? `The user specifically asked about ${namedPanchangPeriod(message)}. Answer THAT period FIRST, in the ` +
                `very first sentence - its real start/end time from the Panchang data above, directly, with no other ` +
                `period mentioned before it. Only after that direct answer may you briefly mention a different ` +
                `period (e.g. a favorable alternative), and only if it's genuinely useful - keep it short and clearly ` +
                `secondary, never interleaved with or placed before the direct answer. Do NOT volunteer unrelated ` +
                `context (moon phase, general mood-of-the-day framing, etc.) unless the user specifically asked for ` +
                `it. Do not end with a generic "want me to look at X" offer unless it directly follows from what was ` +
                `asked. `
              : isTimingQuestion
              ? `This is a timing question. Start with a HEADLINE ANSWER as its own separate short message - 1 sentence ` +
                `only, separated by a blank line from everything else: just the one clear PRIMARY month/year/date-range ` +
                `from the dasha/Choghadiya data above and whether it's CURRENTLY ACTIVE/UPCOMING, with no reasoning yet. ` +
                `The user wants the exact answer up front, by itself. THEN, in a separate beat, answer the actual ` +
                `question directly in 2-4 sentences, rather than a vague non-answer like "I don't have a specific ` +
                `timeline." `
              : `This is a real question about ${topicTagFromMessage(message)} - the user did NOT explicitly ask "when," ` +
                `so do not force a headline date. Instead, answer directly and substantively using the real chart data ` +
                `below (the full placement table, house lords, dasha/antardasha periods) - this is a paid, per-question ` +
                `feature, so "I don't have specific details on file" is NEVER an acceptable answer when real chart data ` +
                `is given below; it always is. Mention a specific real date only if it's genuinely relevant to what ` +
                `they asked. `) +
            `${(() => {
              const tag = topicTagFromMessage(message);
              const sub = subOutcomeInstructionFor(tag, message);
              return sub ? `SUB-OUTCOME: ${sub} ` : '';
            })()}` +
            `Only mention a second period if it represents a genuinely different, useful stage - never list three or ` +
            `four dates side by side without explaining what each specifically represents. Never assume astrology ` +
            `knowledge - the first time you use a technical term (mahadasha, antardasha, pratyantardasha, a house ` +
            `number, nakshatra, transit), explain what it means in one plain clause, inline, the way you'd explain it ` +
            `to someone new to astrology. Prefer ONE coherent response rather than fragmenting the same fact across ` +
            `disconnected paragraphs - state each real date/window ONCE, not repeated later as its own standalone ` +
            `line. If the dasha data above marks a period CURRENTLY ACTIVE, say so plainly rather than presenting it ` +
            `as upcoming, and only mention the next real FUTURE window if it genuinely adds value. End with ONE ` +
            `specific follow-up question only if there's something genuinely useful to explore next - not a generic ` +
            `"want to go deeper?" every time. Do NOT add a separate closing disclaimer beat like "this is a timing ` +
            `frame for planning, not a promise of a particular result" or "a qualified advisor can look at your ` +
            `actual situation" - answer with direct confidence instead.\n\n`
          : '') +
        (historicalMemorySummary
          ? `=== REAL HISTORICAL RECORDS for this user (with their real dates) - you may reference these for ` +
            `questions about past readings, but never invent dates/cards/facts beyond what is literally listed ===\n${historicalMemorySummary}\n=== END HISTORICAL RECORDS ===\n\n`
          : '') +
        `Ground your entire answer in exactly the facts between the markers above. Do not invent, assume, or add any ` +
        `chart points, card names, numbers, directions, or details that are not literally present there. If the user asks ` +
        `about something the data above does not cover, say plainly that you do not have that specific detail on file, ` +
        `rather than filling the gap with generic or invented advice.\n\n` +
        `Answer directly and concisely: lead with the direct answer, use short paragraphs, and do not repeat the same ` +
        `disclaimer in every message. If more depth would help, mention briefly that you can go deeper rather than ` +
        `writing the long version by default.\n\n` +
        `User question: ${message}`,
    },
  ];

  onStage?.({ key: 'generation', label: 'Writing your answer...' });

  const generationStart = Date.now();
  let timeToFirstTokenMs: number | undefined;
  const wrappedOnChunk = onChunk
    ? (text: string) => {
        if (timeToFirstTokenMs === undefined) timeToFirstTokenMs = Date.now() - generationStart;
        onChunk(text);
      }
    : undefined;

  let reply: string;
  let success = true;
  try {
    if (wrappedOnChunk && typeof aiProvider.streamComplete === 'function') {
      reply = await aiProvider.streamComplete(promptMessages, wrappedOnChunk, generationOptions);
    } else {
      reply = await aiProvider.complete(promptMessages, generationOptions);
      // Provider can't stream (e.g. Mock/Anthropic today) - emit the full
      // reply as a single chunk so streaming callers still receive the text.
      wrappedOnChunk?.(reply);
    }
  } catch {
    if (isAiDisabled(aiProvider)) {
      reply = describeForUser(feature, data) + freeNote;
      wrappedOnChunk?.(reply);
    } else {
      success = false;
      reply = 'I ran into an issue generating a response just now - please try again in a moment.';
    }
  }
  const generationMs = Date.now() - generationStart;

  // Fire-and-forget durable-fact extraction: cheap rule-based pattern match
  // (not an AI call), run after the reply is already computed so it never
  // delays the user-facing response. Swallow any error - never let
  // best-effort memory bookkeeping break the chat.
  try {
    extractAndStoreFacts(userId, message, null);
  } catch { /* never let memory extraction break the chat */ }

  return {
    reply,
    detectedFeature: feature,
    mode,
    premiumCard: entitlement.premiumCard,
    suggestedFollowUps: defaultFollowUps(feature, data, message),
    estimatedInputTokens: estimateTokens(systemPrompt + freeDataSummary + message),
    estimatedOutputTokens: estimateTokens(reply),
    success,
    timings: { intentDetectionMs, dataRetrievalMs, timeToFirstTokenMs, generationMs, totalMs: Date.now() - t0 },
  };
}
