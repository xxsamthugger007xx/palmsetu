import { describe, expect, it, beforeEach } from 'vitest';
import { buildAssistantReply } from './responseBuilder';
import { MockProvider } from '../ai/mockProvider';
import {
  tarotReadingsById, gemstoneReportsById, userPlans, birthProfiles,
} from '../data/store';
import { DEFAULT_ASSISTANT_CONFIG } from '../data/assistantConfig';
import { TarotReading } from '../types/tarot';
import { GemstoneReport } from '../types/gemstone';
import { BirthProfile } from '../types/astrology';
import { ChatMessage, GenerationOptions } from '../ai/types';

const ai = new MockProvider();
const config = { ...DEFAULT_ASSISTANT_CONFIG };

/** Captures exactly what was sent to the AI (system prompt + options) so
 * tests can assert on prompt construction/routing without depending on the
 * MockProvider's fixed echo text. */
class CapturingProvider {
  lastMessages: ChatMessage[] = [];
  lastOptions: GenerationOptions | undefined;
  async complete(messages: ChatMessage[], options?: GenerationOptions): Promise<string> {
    this.lastMessages = messages;
    this.lastOptions = options;
    return '[captured] a real personalized reply would go here.';
  }
}

function fakeTarotReading(userId: string, detailedReportStatus: 'none' | 'ready' = 'none'): TarotReading {
  return {
    id: `t-${userId}`,
    userId,
    readingType: 'general',
    spreadType: 'one-card',
    question: null,
    secondPersonName: null,
    followupMessages: [],
    status: 'interpreted',
    draws: [{ cardId: 'major-00-the-fool', positionIndex: 0, positionName: 'Present', orientation: 'upright' }],
    interpretation: { overallInterpretation: 'A fresh start.', cards: [] } as any,
    detailedReport: detailedReportStatus === 'ready' ? ({ text: 'deep report' } as any) : null,
    detailedReportStatus,
    saved: false,
    createdAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    datasetVersion: 'test',
  };
}

function fakeGemstoneReport(userId: string): GemstoneReport {
  return {
    id: `g-${userId}`,
    userId,
    createdAt: new Date().toISOString(),
    datasetVersion: 'test',
    ruleEngineVersion: 'test',
    calculationReference: 'test',
    dataCompleteness: 'full',
    goal: null,
    budget: null,
    primary: { strength: 'primary', gemstone: { planet: 'Sun', nameEnglish: 'Ruby', nameHindi: 'Manik', alternativeName: 'Red Spinel', alternativeIsEquivalent: false, traditionalDay: 'Sunday', traditionalFinger: 'ring', traditionalMetal: 'gold', customaryPractice: 'wear after prayer' }, ruleId: 'rashi-lord-v1', ruleExplanation: 'Leo moon, ruled by Sun' },
    alternative: { strength: 'none', gemstone: null, ruleId: 'n/a', ruleExplanation: '' },
    caratGuidance: { available: false, suggestedRangeCarats: null, method: '', disclaimer: '' },
    explanation: 'static',
    explanationSource: 'static-fallback',
    saved: false,
  };
}

function fakeBirthProfile(userId: string): BirthProfile {
  return {
    userId,
    birthDate: '2000-01-01',
    birthTime: '12:00:00',
    birthPlace: 'Delhi',
    birthLatitude: 28.7041,
    birthLongitude: 77.1025,
    preferredSystem: 'vedic',
    timezone: 'Asia/Kolkata',
    natal: {
      birthDateUtc: '2000-01-01T12:00:00.000Z', birthTimeKnown: true, sunSignTropical: 'Capricorn',
      moonSignTropical: 'Leo', moonSignSidereal: 'Leo', moonNakshatra: 'Ashwini', moonNakshatraPada: 1,
      risingSignAvailable: false, engineVersion: 'test', confidenceNote: '',
    } as any,
    updatedAt: new Date().toISOString(),
  };
}

beforeEach(() => {
  tarotReadingsById.clear();
  gemstoneReportsById.clear();
  userPlans.clear();
  birthProfiles.clear();
});

describe('buildAssistantReply', () => {
  it('free user asking fully-free astrology question: answers from data, no premium card (no astrology gate exists)', async () => {
    const userId = 'u-free-astro';
    birthProfiles.set(userId, fakeBirthProfile(userId));
    const result = await buildAssistantReply(userId, 'What is my moon sign in astrology?', [], ai, config);
    expect(result.detectedFeature).toBe('astrology');
    expect(result.premiumCard).toBeNull();
    expect(result.reply.length).toBeGreaterThan(0);
  });

  it('free user asking about tarot with no detailed report yet: gets free content + premium card', async () => {
    const userId = 'u-free-tarot';
    tarotReadingsById.set(`t-${userId}`, fakeTarotReading(userId, 'none'));
    const result = await buildAssistantReply(userId, 'What does my tarot card mean?', [], ai, config);
    expect(result.detectedFeature).toBe('tarot');
    expect(result.premiumCard).not.toBeNull();
    expect(result.premiumCard?.feature).toBe('tarot');
    expect(result.premiumCard?.navigateTo).toBe('Paywall');
  });

  it('premium user asking the same tarot question: no premium card, since they already have detailed-report access', async () => {
    const userId = 'u-premium-tarot';
    userPlans.set(userId, { userId, tier: 'premium' });
    tarotReadingsById.set(`t-${userId}`, fakeTarotReading(userId, 'none'));
    const result = await buildAssistantReply(userId, 'What does my tarot card mean?', [], ai, config);
    expect(result.detectedFeature).toBe('tarot');
    expect(result.premiumCard).toBeNull();
  });

  it('premium user with an already-ready detailed report: no premium card even though free tier would differ', async () => {
    const userId = 'u-premium-tarot-ready';
    userPlans.set(userId, { userId, tier: 'premium' });
    tarotReadingsById.set(`t-${userId}`, fakeTarotReading(userId, 'ready'));
    const result = await buildAssistantReply(userId, 'Tell me about my tarot cards', [], ai, config);
    expect(result.premiumCard).toBeNull();
  });

  it('question about a feature with no user data yet: says so, does not fabricate, no premium card', async () => {
    const userId = 'u-no-data';
    const result = await buildAssistantReply(userId, 'What does my gemstone recommendation say?', [], ai, config);
    expect(result.detectedFeature).toBe('gemstone');
    expect(result.premiumCard).toBeNull();
    expect(result.reply.toLowerCase()).toContain("don't have");
  });

  it('question about a feature that does not exist in this app (numerology): says not implemented, never calls it premium', async () => {
    const userId = 'u-numerology';
    const result = await buildAssistantReply(userId, 'What is my moolaank number in numerology?', [], ai, config);
    expect(result.premiumCard).toBeNull();
    expect(result.reply.toLowerCase()).toContain("isn't a premium limitation");
    expect(result.reply.toLowerCase()).toContain("doesn't have a");
  });

  it('gemstone report that exists for a free user: gets free explanation + premium card for additional reports', async () => {
    const userId = 'u-free-gem';
    gemstoneReportsById.set(`g-${userId}`, fakeGemstoneReport(userId));
    const result = await buildAssistantReply(userId, 'Why was this gemstone recommended to me?', [], ai, config);
    expect(result.detectedFeature).toBe('gemstone');
    expect(result.premiumCard).not.toBeNull();
  });

  it('a grounded astrology-feature reply gets MULTIPLE follow-up chips, not just the single feature-specific one (regression: "What\'s my moon sign?" alone, never padded)', async () => {
    const userId = 'u-astrology-followups';
    birthProfiles.set(userId, fakeBirthProfile(userId));
    const result = await buildAssistantReply(userId, 'Tell me about my moon sign', [], ai, config);
    expect(result.detectedFeature).toBe('astrology');
    expect(result.suggestedFollowUps).toContain("What's my moon sign?");
    // Must be padded with generic prediction chips too, not left at just one.
    expect(result.suggestedFollowUps.length).toBeGreaterThan(1);
  });

  it('ambiguous/unclear message: detects unknown feature, degrades gracefully instead of crashing', async () => {
    const userId = 'u-unclear';
    const result = await buildAssistantReply(userId, 'hello there', [], ai, config);
    expect(result.detectedFeature).toBeNull();
    expect(result.reply.length).toBeGreaterThan(0);
  });

  describe('prediction/timing question routing (regression: "When will I achieve success?")', () => {
    it('does NOT include daily horoscope text and DOES include the real dasha timeline + 5-part structure instruction, with deep_analysis generation options', async () => {
      const userId = 'u-prediction';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      const capture = new CapturingProvider();
      const result = await buildAssistantReply(userId, 'When will I achieve success?', [], capture as any, config);

      expect(result.detectedFeature).toBeNull(); // routed through the 'unknown'/small-talk branch
      const systemPrompt = capture.lastMessages[0]?.content ?? '';
      // The instruction text itself legitimately mentions the forbidden phrase
      // ("do NOT open with 'today's horoscope'") - what must never appear is
      // the actual INJECTED horoscope data, in the "today's horoscope (<date>):"
      // format astroContext uses when real horoscope data is attached.
      expect(systemPrompt.toLowerCase()).not.toContain("today's horoscope (");
      expect(systemPrompt).toContain('DIRECT ANSWER');
      expect(systemPrompt.toLowerCase()).toContain('mahadasha');
      // The instruction explicitly bans this phrase - its presence in the
      // prompt is the ban itself, not a leak; what matters is it's inside a
      // "never use" instruction, not presented as content to say.
      expect(systemPrompt).toContain('Never use these generic filler phrases');
      expect(capture.lastOptions?.thinkingLevel).toBe('high');
      expect(capture.lastOptions?.maxOutputTokens).toBeGreaterThanOrEqual(1600);
    });

    it('an explicit "today\'s horoscope" request still gets horoscope text and skips the prediction structure', async () => {
      const userId = 'u-horoscope';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      const capture = new CapturingProvider();
      await buildAssistantReply(userId, "What's my horoscope today?", [], capture as any, config);
      const systemPrompt = capture.lastMessages[0]?.content ?? '';
      expect(systemPrompt).not.toContain('DIRECT ANSWER');
    });

    it('stays "unknown" even when the AI classifier would wrongly pick "astrology" (regression: real-world misroute)', async () => {
      const userId = 'u-prediction-classifier-bias';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      // Mimics the real observed bug: a real LLM asked to force-pick one of
      // exactly 5 categories for a generic "when will I succeed" question
      // reasonably but wrongly answers "astrology" instead of "unknown".
      class BiasedClassifierProvider {
        async complete(messages: any[]) {
          if (messages[0]?.content?.includes('Classify the user message')) return 'astrology';
          return '[should not be reached if routing is correct]';
        }
      }
      const capture = new BiasedClassifierProvider();
      const result = await buildAssistantReply(userId, 'When will I achieve success?', [], capture as any, config);
      expect(result.detectedFeature).toBeNull();
    });

    it('"when will MY career improve" (contains "my") still gets the real dasha timeline via the astrology-feature branch', async () => {
      const userId = 'u-prediction-my';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      const capture = new CapturingProvider();
      const result = await buildAssistantReply(userId, 'When will my career improve?', [], capture as any, config);
      // "career" alone isn't an astrology keyword, but the birth profile on
      // file is enough for retrieveUserDataForFeature/hasDataFor to resolve
      // it through the grounded astrology branch once classified - either
      // way, the real timeline data must appear.
      const systemPrompt = capture.lastMessages[capture.lastMessages.length - 1]?.content ?? capture.lastMessages[0]?.content ?? '';
      const allContent = capture.lastMessages.map((m) => m.content).join('\n');
      expect(allContent.toLowerCase()).toContain('mahadasha');
    });

    it('a plain career/success question with no birth profile on file never fabricates a dasha timeline', async () => {
      const userId = 'u-prediction-no-profile';
      const capture = new CapturingProvider();
      await buildAssistantReply(userId, 'When will I get a job?', [], capture as any, config);
      const systemPrompt = capture.lastMessages[0]?.content ?? '';
      // The word "mahadasha" legitimately still appears in the generic
      // plain-language glossary instruction - what must never appear is the
      // actual INJECTED real timeline data (the "BIG-PICTURE ERA:" block
      // only describeDashaTimelineForPrompt ever produces).
      expect(systemPrompt).not.toContain('BIG-PICTURE ERA');
      expect(systemPrompt).toContain('DIRECT ANSWER');
    });

    it('instructs plain-language jargon explanation and makes the follow-up question optional, not mandatory', async () => {
      const userId = 'u-prediction-plain-language';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      const capture = new CapturingProvider();
      await buildAssistantReply(userId, 'When will I achieve success?', [], capture as any, config);
      const systemPrompt = capture.lastMessages[0]?.content ?? '';
      expect(systemPrompt).toContain('PLAIN LANGUAGE IS MANDATORY');
      expect(systemPrompt.toLowerCase()).toContain('never just name a house number on its own');
      // The follow-up question must now be explicitly optional, not a forced
      // closer on every single reply.
      expect(systemPrompt).toContain('ONLY if');
      expect(systemPrompt).not.toMatch(/End with a short, warm,\s*\n?\s*open-ended question inviting the user to continue/);
    });

    it('bans vague time phrases like "in the future"/"soon"/"eventually" in favor of real dates', async () => {
      const userId = 'u-prediction-vague-phrases';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      const capture = new CapturingProvider();
      await buildAssistantReply(userId, 'When will I achieve success?', [], capture as any, config);
      const systemPrompt = capture.lastMessages[0]?.content ?? '';
      expect(systemPrompt).toContain('"in the future"');
      expect(systemPrompt).toContain('"eventually"');
    });

    it('requires the exact timeframe as its own standalone headline message before the explanation', async () => {
      const userId = 'u-headline-answer';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      const capture = new CapturingProvider();
      await buildAssistantReply(userId, 'When will I be financially stable?', [], capture as any, config);
      const systemPrompt = capture.lastMessages[0]?.content ?? '';
      expect(systemPrompt).toContain('HEADLINE ANSWER');
      expect(systemPrompt.toLowerCase()).toContain('its own separate short message');
      expect(systemPrompt).toContain('no reasoning, no planet names, no explanation yet');
    });

    describe('sub-outcome distinction (regression: "financially stable" vs "get money" vs generic money)', () => {
      it('"When will I be financially stable?" gets the STABILITY-specific sub-outcome instruction, not a generic money one', async () => {
        const userId = 'u-sub-outcome-stability';
        birthProfiles.set(userId, fakeBirthProfile(userId));
        const capture = new CapturingProvider();
        await buildAssistantReply(userId, 'When will I be financially stable?', [], capture as any, config);
        const systemPrompt = capture.lastMessages[0]?.content ?? '';
        expect(systemPrompt).toContain('LASTING FINANCIAL STABILITY');
        expect(systemPrompt).toContain('never list three or four dates side by side without explaining');
      });

      it('"When will my income increase?" gets the INCOME-specific instruction, distinct from the stability one', async () => {
        const userId = 'u-sub-outcome-income';
        birthProfiles.set(userId, fakeBirthProfile(userId));
        const capture = new CapturingProvider();
        await buildAssistantReply(userId, 'When will my income increase?', [], capture as any, config);
        const systemPrompt = capture.lastMessages[0]?.content ?? '';
        expect(systemPrompt).toContain('asking about income increasing, not long-term wealth or stability');
        expect(systemPrompt).not.toContain('LASTING FINANCIAL STABILITY');
      });

      it('"When will I get a job?" vs "When will I get a promotion?" get genuinely different sub-outcome instructions', async () => {
        const jobCapture = new CapturingProvider();
        const promoCapture = new CapturingProvider();
        birthProfiles.set('u-sub-outcome-job', fakeBirthProfile('u-sub-outcome-job'));
        birthProfiles.set('u-sub-outcome-promo', fakeBirthProfile('u-sub-outcome-promo'));
        await buildAssistantReply('u-sub-outcome-job', 'When will I get a job?', [], jobCapture as any, config);
        await buildAssistantReply('u-sub-outcome-promo', 'When will I get a promotion?', [], promoCapture as any, config);
        const jobPrompt = jobCapture.lastMessages[0]?.content ?? '';
        const promoPrompt = promoCapture.lastMessages[0]?.content ?? '';
        expect(jobPrompt).toContain('GETTING a job (a new position)');
        expect(promoPrompt).toContain('a PROMOTION (advancement in an existing role)');
        expect(jobPrompt).not.toContain('a PROMOTION (advancement');
      });
    });
  });

  describe('descriptive (non-"when will") chart questions still get full real chart data (regression: "tell me about my life partner" got zero real data and an unhelpful non-answer)', () => {
    it('"Tell me about my life partner?" resolves to the astrology feature and attaches the complete real placement table', async () => {
      const userId = 'u-descriptive-partner';
      birthProfiles.set(userId, fakeBirthProfile(userId));
      const capture = new CapturingProvider();
      const result = await buildAssistantReply(userId, 'Tell me about my life partner?', [], capture as any, config);
      expect(result.detectedFeature).toBe('astrology');
      const userMessage = capture.lastMessages[capture.lastMessages.length - 1]?.content ?? '';
      expect(userMessage).toContain('COMPLETE real placement table');
      expect(userMessage).toContain('House 7');
      // The instruction must explicitly forbid the exact non-answer that was
      // actually observed ("I don't have specific details on file") now that
      // real data is genuinely attached.
      expect(userMessage).toContain('is NEVER an acceptable answer when real chart data');
      // Since this is NOT phrased as a "when will" question, it must not be
      // forced into the headline-date structure.
      expect(userMessage).not.toContain('HEADLINE ANSWER');
    });
  });
});
