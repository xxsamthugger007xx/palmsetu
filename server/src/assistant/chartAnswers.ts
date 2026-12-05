/**
 * Built-in (no AI) answers that come straight from the person's own computed birth chart, plus app questions and a
 * light normaliser for the commonest Hinglish / Hindi / Spanish phrasings.
 */
import { BirthProfile } from '../types/astrology';
import { buildPredictiveAstrologyContext } from '../astrology/predictiveContext';
import { computeDashaTimeline } from '../astrology/dashaTimeline';
import { computePlanetSiderealPositions, TROPICAL_SIGNS } from '../astrology/engine';

/** Turns common non-English or Hinglish questions into the English the topic matcher understands. */
const PHRASES: [RegExp, string][] = [
  [/(shaadi|shadi|vivah).*(kab|when)|kab.*(shaadi|shadi|vivah)|शादी|विवाह|cu[aá]ndo me casar/i, 'When will I get married?'],
  [/(naukri|nokri).*(kab)|kab.*(naukri|nokri)|नौकरी|cu[aá]ndo.*(trabajo|empleo)/i, 'When will I get a job?'],
  [/(pyaar|pyar|love).*(kab)|kab.*(pyaar|pyar)|प्यार|cu[aá]ndo.*amor/i, 'When will I find love?'],
  [/(paisa|paise|ameer).*(kab)|kab.*(paisa|paise|ameer)|पैसा|पैसे|अमीर|cu[aá]ndo.*(dinero|rico|rica)/i, 'When will I be rich?'],
  [/(aaj|aj) ka din|aaj kaisa|आज|c[oó]mo (ser[aá]|va) (mi d[ií]a|hoy)/i, 'How will my day go today?'],
  [/\bkal ka din|कल|c[oó]mo ser[aá] ma[nñ]ana/i, 'How will my day go tomorrow?'],
];

export function normalizeQuestion(message: string): string {
  return PHRASES.find(([re]) => re.test(message))?.[1] ?? message;
}

const monthYear = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const NEED_PROFILE = 'Add your birth date, time and place under Profile, then Astrology & birth details, and I can answer that from your own chart.';

const APP_HELP: [RegExp, string][] = [
  [/delete (my )?(account|data)/i, 'Go to Profile, then Account management, and choose Delete account. This removes your account and its data.'],
  [/cancel.*(subscription|premium|plan)|refund/i, 'Subscriptions are managed by the store you bought through: open Google Play (or the App Store), go to Subscriptions and cancel there. For refunds, write to support@palmsetu.com.'],
  [/(change|edit|update).*(language|bhasha)/i, 'Go to Profile, then Language, and pick the one you want.'],
  [/(change|edit|update).*(birth|name|dob|details|profile)/i, 'Go to Profile: Personal information for your name, or Astrology & birth details for your date, time and place of birth.'],
  [/contact|support|complain|customer care/i, 'You can write to support@palmsetu.com and the team will help.'],
  [/(is (this|it)) (real|fake|true|accurate|correct)|can i trust|does astrology work/i, 'The positions in your chart are calculated from real astronomy. What they mean comes from traditional astrology, which is not scientifically proven, so use it for reflection and not as a certainty.'],
  [/are you (a )?(human|real person|bot|robot|machine)/i, 'No, I am Palm Setu\'s automated assistant, not a person.'],
  [/(what('s| is) the )?(time|date) (is it|today)\b|what time is it|today'?s date/i, 'I can\'t read your clock, but your phone shows the exact time. Ask me about good time windows for today and I\'ll give them.'],
  [/\bweather\b|\bnews\b|cricket score|\bscore\b|prime minister|president of|capital of/i, 'I can\'t look up live news or general facts here. I\'m built for astrology, tarot, palmistry, gemstones, Vastu and everyday guidance.'],
];

/** A direct answer for chart and app questions, or null to let the other built-in answers handle it. */
export function chartAnswer(message: string, profile: BirthProfile | null | undefined): string | null {
  const text = message.toLowerCase();
  const help = APP_HELP.find(([re]) => re.test(text));
  if (help) return help[1];

  const asks = {
    sun: /\bsun sign\b|\bzodiac sign\b|\bmy zodiac\b|\bmy star sign\b/.test(text),
    moon: /\bmoon sign\b|\brashi\b|\braashi\b/.test(text),
    asc: /\bascendant\b|\blagna\b|\brising sign\b/.test(text),
    nakshatra: /\b(my )?(nakshatra|birth star)\b/.test(text) && /\bmy\b|\bi\b/.test(text),
    dasha: /\b(dasha|mahadasha|antardasha)\b/.test(text),
    sadeSati: /sade ?sati/.test(text),
    manglik: /ma+nglik|mangal dosh/.test(text),
    chart: /\b(my )?(birth ?chart|kundli|kundali|horoscope chart)\b|about my chart/.test(text) && /\bmy\b/.test(text) && !/match/.test(text),
    lucky: /\blucky (number|no)\b/.test(text),
  };
  if (!Object.values(asks).some(Boolean)) return null;
  if (!profile) return NEED_PROFILE;

  const n = profile.natal;
  const hasPlace = profile.birthLatitude != null && profile.birthLongitude != null;
  const chart = hasPlace ? buildPredictiveAstrologyContext({
    birthDate: profile.birthDate, birthTime: profile.birthTime, timezone: profile.timezone,
    latitude: profile.birthLatitude!, longitude: profile.birthLongitude!, birthTimeKnown: n.birthTimeKnown,
  }) : null;

  if (asks.lucky) {
    let lucky = profile.birthDate.replace(/\D/g, '').split('').reduce((a, b) => a + Number(b), 0);
    while (lucky > 9) lucky = String(lucky).split('').reduce((a, b) => a + Number(b), 0);
    return `From your birth date, your life path number is ${lucky}, traditionally taken as your lucky number.`;
  }
  if (asks.sadeSati) {
    const saturn = computePlanetSiderealPositions(new Date()).find((p) => p.planet === 'Saturn');
    const from = saturn ? ((TROPICAL_SIGNS as readonly string[]).indexOf(saturn.sign) - (TROPICAL_SIGNS as readonly string[]).indexOf(n.moonSignSidereal) + 12) % 12 + 1 : 0;
    const phase = from === 12 ? 'the first phase' : from === 1 ? 'the middle phase' : from === 2 ? 'the final phase' : null;
    return `Sade Sati is the stretch when Saturn passes through the sign before your Moon sign, your Moon sign and the one after it (about seven and a half years). Your Moon sign is ${n.moonSignSidereal} and Saturn is now in ${saturn?.sign}. ${phase ? `So you are in ${phase} of Sade Sati. Traditionally it rewards patience, discipline and honest effort.` : 'So you are not in Sade Sati at the moment.'}`;
  }
  if (asks.manglik) {
    const mars = chart?.placements.find((p) => p.planet === 'Mars');
    if (!mars) return 'To check for Mangal dosha I need your exact birth time and place. Add them under Profile, then Astrology & birth details.';
    const dosha = [1, 2, 4, 7, 8, 12].includes(mars.house);
    return `Mars is in house ${mars.house} of your chart, counted from your ascendant. ${dosha ? 'Traditions that count this house would call you Manglik. It is very common, has many recognised cancellations, and is not a reason to worry; a full kundli match looks at both people.' : 'That is not one of the Manglik houses (1, 2, 4, 7, 8, 12), so by this common test you are not Manglik.'}`;
  }
  if (asks.dasha) {
    const t = hasPlace ? computeDashaTimeline(profile.birthDate, profile.birthTime, profile.timezone, profile.birthLatitude!, profile.birthLongitude!) : null;
    if (!t) return NEED_PROFILE;
    return `You are in the ${t.current.lord} mahadasha (a main planetary period) until ${monthYear(t.current.endDate)}, and inside it the ${t.currentAntardasha.lord} sub-period until ${monthYear(t.currentAntardasha.endDate)}. ${t.next.lord} follows as the next main period.`;
  }
  if (asks.asc) {
    return chart?.birthTimeKnown ? `Your ascendant (Lagna, the sign rising when you were born) is ${chart.ascendantSign}.` : 'Your ascendant needs your exact birth time and place. Add them under Profile, then Astrology & birth details.';
  }
  if (asks.nakshatra) return `Your birth star (nakshatra) is ${n.moonNakshatra}, pada ${n.moonNakshatraPada}.`;
  if (asks.sun) return `Your sun sign (Western) is ${n.sunSignTropical}. In Vedic astrology your Moon sign, ${n.moonSignSidereal}, matters most.`;
  if (asks.moon) return `Your Moon sign (rashi) is ${n.moonSignSidereal} in the Vedic system.`;
  return `Your chart at a glance: Moon sign ${n.moonSignSidereal}, birth star ${n.moonNakshatra}, sun sign ${n.sunSignTropical}${chart?.birthTimeKnown ? `, ascendant ${chart.ascendantSign}` : ''}. Ask me about any of these, your current dasha, Sade Sati or Manglik status.`;
}
