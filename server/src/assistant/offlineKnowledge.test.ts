import { describe, expect, it } from 'vitest';
import { answerWithoutAi, fixedTimingForPrompt } from './offlineKnowledge';

const ctx = { moonSign: 'Scorpio', localDate: '2026-11-26' };

describe('answerWithoutAi', () => {
  const cases: [string, RegExp][] = [
    ['hello', /Namaste|Hello/],
    ['I have a meeting at 4pm, how will it go?', /Scorpio|prepare|Prepare|Go in steady/i],
    ['will my interview go well', /Prepare|steady/i],
    ['my boyfriend and I keep fighting', /Relationships|heart|breakup|love/i],
    ['should I invest in shares', /financial advisor/i],
    ['should I quit my job', /career|Career|resume|stuck/i],
    ['I feel so anxious', /breathe|Breathe/i],
    ['tell me a joke', /\?|!|\./],
    ['12 * 7', /= 84/],
    ['born on 5/7', /Gemini/],
    ['numerology 14/03/1995', /life path number/],
    ['what does this dream mean, I was flying', /Dreams/],
    ['good time to start a business', /morning/],
    ['what is the capital of france', /astrology|guidance|situation/],
    ['how much is premium', /Premium/],
  ];
  for (const [q, re] of cases) {
    it(`answers: ${q}`, () => {
      const a = answerWithoutAi(q, ctx);
      expect(a.length).toBeGreaterThan(8);
      expect(a).toMatch(re);
    });
  }
  it('works without any profile', () => { expect(answerWithoutAi('will it rain tomorrow')).toBeTruthy(); });
});

describe('fixedTimingForPrompt (same question, same chart = same window)', () => {
  const e = (lord: string, start: string, end: string) => ({ lord, startDate: `${start}-01T00:00:00.000Z`, endDate: `${end}-01T00:00:00.000Z` }) as any;
  const timeline = {
    current: e('Ketu', '2020-03', '2027-03'), next: e('Venus', '2027-03', '2047-03'),
    currentAntardasha: e('Mercury', '2026-03', '2027-03'), upcomingAntardashas: [e('Venus', '2027-03', '2030-07'), e('Sun', '2030-07', '2031-07')],
    currentPratyantardasha: e('Jupiter', '2026-12', '2027-01'), upcomingPratyantardashas: [e('Saturn', '2027-01', '2027-03')],
    asOfIso: '2026-12-23T00:00:00.000Z',
  } as any;

  it('career: the running Mercury sub-period, exact month from the next window AHEAD of today (Saturn), identical every time', () => {
    const a = fixedTimingForPrompt(timeline, 'When will I achieve success in my career?');
    expect(a).toBe(fixedTimingForPrompt(timeline, 'When will I achieve success in my career?'));
    expect(a).toContain('EXACT ANSWER MONTH: January 2027');
    expect(a).toContain('Main window for career: Mercury period, from now until March 2027 (already running)');
    expect(a).not.toContain('March 2026');
    expect(a).toContain('Next window for career: Sun period, July 2030 to July 2031 (FUTURE)');
  });

  it('marriage with a real chart needs two links: inside the Venus sub-period, the window of Saturn as 7th lord (Leo ascendant)', () => {
    const chart = { ascendantSign: 'Leo', houses: { Mercury: 10, Saturn: 10, Rahu: 10, Sun: 11, Mars: 11, Jupiter: 11, Venus: 12, Moon: 4, Ketu: 4 } };
    const m = fixedTimingForPrompt(timeline, 'When will I get married?', chart);
    expect(m).toContain('Main window for marriage: Venus period, March 2027 to July 2030');
    expect(m).toMatch(/The exact month comes from the Saturn period[^\n]*lord of the 7th house/);
  });

  it('uses THIS chart: for a Leo ascendant the 10th lord is Venus, so a Venus major period opening soon is the career answer', () => {
    const chart = { ascendantSign: 'Leo', houses: { Mercury: 10, Saturn: 10, Rahu: 10, Sun: 11, Mars: 11, Jupiter: 11, Venus: 12, Moon: 4, Ketu: 4 } };
    const c = fixedTimingForPrompt(timeline, 'When will I get success in my career?', chart);
    expect(c).toContain('EXACT ANSWER MONTH: March 2027');
    expect(c).toContain('a Venus major period begins');
    expect(c).toContain('Venus is lord of the 10th house in this chart');
  });

  it('marriage: the next Venus sub-period, not a short window that happens to be running now', () => {
    const m = fixedTimingForPrompt(timeline, 'When will I get married?');
    expect(m).toContain('Main window for marriage: Venus period, March 2027 to July 2030 (FUTURE)');
    expect(m).toMatch(/EXACT ANSWER MONTH: \w+ (2027|2028|2029|2030)/);
    expect(m).toContain('not a prediction that it will happen');
  });
});
