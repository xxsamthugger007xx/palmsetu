import { describe, it, expect } from 'vitest';
import { buildPredictiveAstrologyContext, describePredictiveContextForPrompt, topicHousesFromMessage } from './predictiveContext';

const REAL_BIRTH = {
  birthDate: '2002-06-23', birthTime: '10:00:00', timezone: 'Asia/Kolkata',
  latitude: 28.7041, longitude: 77.1025, birthTimeKnown: true,
};

describe('buildPredictiveAstrologyContext', () => {
  it('computes a real ascendant and a placement for all 9 grahas, each with a house 1-12', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, asOf: new Date('2026-12-02') });
    expect(ctx).not.toBeNull();
    if (!ctx) return;
    expect(ctx.ascendantSign).toBeTruthy();
    const planets = ctx.placements.map((p) => p.planet);
    for (const p of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
      expect(planets).toContain(p);
    }
    for (const placement of ctx.placements) {
      expect(placement.house).toBeGreaterThanOrEqual(1);
      expect(placement.house).toBeLessThanOrEqual(12);
    }
  });

  it('returns null when birth time is missing (houses/ascendant must never be guessed)', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, birthTime: null, birthTimeKnown: false });
    expect(ctx).toBeNull();
  });

  it('computes real current transits as houses from the real natal ascendant, all within 1-12', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, asOf: new Date('2026-12-02') });
    expect(ctx).not.toBeNull();
    if (!ctx) return;
    expect(ctx.transits.length).toBeGreaterThan(0);
    for (const t of ctx.transits) {
      expect(t.house).toBeGreaterThanOrEqual(1);
      expect(t.house).toBeLessThanOrEqual(12);
    }
  });

  it('includes the real dasha/antardasha/pratyantardasha timeline', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, asOf: new Date('2026-12-02') });
    expect(ctx).not.toBeNull();
    if (!ctx) return;
    expect(ctx.dasha.current.lord).toBeTruthy();
    expect(ctx.dasha.currentAntardasha.lord).toBeTruthy();
    expect(ctx.dasha.currentPratyantardasha.lord).toBeTruthy();
  });
});

describe('topicHousesFromMessage', () => {
  it('picks different real house sets for different life-area questions', () => {
    const marriage = topicHousesFromMessage('When will I get married?');
    const career = topicHousesFromMessage('When will my career improve?');
    expect(marriage.map((h) => h.house)).toContain(7);
    expect(career.map((h) => h.house)).toContain(10);
    expect(marriage).not.toEqual(career);
  });

  it('matches inflected forms like "financially"/"promotion" (regression: \\b-anchored prefix regexes missed these)', () => {
    const financially = topicHousesFromMessage('When will I be financially stable?');
    const promotion = topicHousesFromMessage('When will I get a promotion?');
    const genericFallback = topicHousesFromMessage('xyz unrelated gibberish');
    // Before the fix, both fell through to the generic "success" house set
    // (house 10/11/9/1) instead of their real money/job-specific houses.
    expect(financially.map((h) => h.house)).toContain(2); // money -> 2nd house (wealth/savings)
    expect(promotion.map((h) => h.house)).toContain(6); // job -> 6th house (employment/service)
    expect(financially).not.toEqual(genericFallback);
    expect(promotion).not.toEqual(genericFallback);
  });
});

describe('describePredictiveContextForPrompt - complete placement table (regression: model guessed a house for a planet outside the topic-filtered set)', () => {
  it('includes every one of the 9 real grahas with their real house, regardless of topic filtering', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, asOf: new Date('2026-12-02') });
    expect(ctx).not.toBeNull();
    if (!ctx) return;
    // Ask about a narrow topic (marriage -> houses 7/2/5) that would NOT by
    // itself cover every planet - the complete table must still list all 9.
    const text = describePredictiveContextForPrompt(ctx, 'When will I get married?');
    for (const planet of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu']) {
      const entry = ctx.placements.find((p) => p.planet === planet)!;
      expect(text).toContain(`${planet}: house ${entry.house}`);
    }
  });

  it('instructs the model to never mention a planet\'s house unless it is literally in the complete table, and never issue a mid-conversation correction', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, asOf: new Date('2026-12-02') });
    expect(ctx).not.toBeNull();
    if (!ctx) return;
    const text = describePredictiveContextForPrompt(ctx, 'When will I get married?');
    expect(text).toContain('do not mention that planet\'s house at all rather than guessing one');
    expect(text).toContain('Never issue a mid-conversation "correction"');
  });
});

describe('describePredictiveContextForPrompt', () => {
  it('selects topic-relevant houses and states the real ascendant, never fabricating a yoga/divisional chart claim', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, asOf: new Date('2026-12-02') });
    expect(ctx).not.toBeNull();
    if (!ctx) return;
    const text = describePredictiveContextForPrompt(ctx, 'When will I get married?');
    expect(text).toContain('House 7');
    expect(text).toContain(ctx.ascendantSign);
    expect(text.toLowerCase()).toContain('never invent a yoga');
  });

  it('different questions in the same chart select genuinely different house sets', () => {
    const ctx = buildPredictiveAstrologyContext({ ...REAL_BIRTH, asOf: new Date('2026-12-02') });
    expect(ctx).not.toBeNull();
    if (!ctx) return;
    const marriageText = describePredictiveContextForPrompt(ctx, 'When will I get married?');
    const careerText = describePredictiveContextForPrompt(ctx, 'When will my career improve?');
    expect(marriageText).toContain('House 7');
    expect(careerText).toContain('House 10');
    expect(careerText).not.toContain('House 7 (marriage/partnership)');
  });
});
