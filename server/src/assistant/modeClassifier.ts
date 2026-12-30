import { GenerationOptions } from '../ai/types';

export type AssistantMode = 'fast' | 'deep_analysis' | 'premium_report';

/**
 * Lightweight rule-based mode classification - deliberately NOT an extra AI
 * call. Running a second model request just to decide how to run the first
 * one would add real network latency to every message, defeating the whole
 * point of a fast default path. Keyword/heuristic matching is instant, free,
 * and good enough: when uncertain, this always falls back to 'fast' per the
 * task's own instruction ("if uncertain, default to FAST MODE").
 */
const DEEP_ANALYSIS_KEYWORDS = [
  'detailed', 'in-depth', 'in depth', 'comprehensive', 'complete analysis', 'full analysis',
  'dasha', 'marriage', 'compare', 'comparison', 'multiple placements', 'career analysis',
  'relationship analysis', 'deep dive', 'thorough', 'explain everything', 'all the details',
  // A specific prediction/timing question ("when will I...", "will I get...")
  // deserves real reasoning room and output length, not the 800-token fast
  // cap - a one-line answer to "when will I achieve success" is exactly the
  // generic, shallow reply this mode exists to avoid.
  'when will', 'will i ', 'how soon', 'how long until', 'when do i', 'when does',
  'when is the right time', 'when should i',
];

const PREMIUM_REPORT_KEYWORDS = [
  'full report', 'premium report', 'detailed report', 'complete report', 'unlock',
  'pdf report', 'the full reading', 'entire reading',
];

/**
 * Classifies a message into a processing mode. `hasPremiumUpsell` comes from
 * the entitlement check that already ran for this feature/user, so this
 * never re-derives entitlement logic - it only decides how much reasoning
 * budget/output length to spend on the (always free-data-only, never
 * locked-content) reply that will actually be generated.
 */
export function classifyMode(message: string, hasPremiumUpsell: boolean): AssistantMode {
  const text = message.toLowerCase();

  const mentionsPremiumReport = PREMIUM_REPORT_KEYWORDS.some((kw) => text.includes(kw));
  if (mentionsPremiumReport && hasPremiumUpsell) {
    return 'premium_report';
  }

  if (DEEP_ANALYSIS_KEYWORDS.some((kw) => text.includes(kw))) {
    return 'deep_analysis';
  }

  // A long, multi-clause question is also a reasonable signal that the user
  // wants more than a one-line answer, without requiring a specific keyword.
  if (message.length > 220) {
    return 'deep_analysis';
  }

  return 'fast';
}

/**
 * Per-mode Gemini generation config. 'premium_report' intentionally uses the
 * same fast/concise config as 'fast' - this mode never generates the actual
 * locked report content inline (that stays in the dedicated premium-report
 * endpoints, e.g. /tarot/readings/:id/detailed-report), it only affects
 * which analytics bucket the chat reply is logged under and, via the prompt,
 * how clearly it points the user at the real premium flow. Only
 * 'deep_analysis' actually gets more reasoning budget and output room.
 */
export function generationOptionsForMode(mode: AssistantMode): GenerationOptions {
  // Tokens only where they help: timing questions get a little thinking (reading the dasha dates), everything else
  // answers straight from the chart data in the prompt with no thinking at all. Measured on real questions: 'high'
  // spent ~2,700 thinking tokens per timing answer, and thinking on simple answers added ~1,000 with no better result.
  if (mode === 'deep_analysis') {
    return { thinkingLevel: 'low', maxOutputTokens: 1200 };
  }
  return { thinkingLevel: 'low', maxOutputTokens: 800, noThinking: true };
}
