/**
 * How a particular day sits against the person's own birth chart: Chandra Bala (today's Moon sign counted from the
 * birth Moon sign) and Tara Bala (today's nakshatra counted from the birth nakshatra). Computed here, never guessed by
 * the AI. The meaning of each result lives in server/knowledge/day-guide.txt.
 */
import fs from 'fs';
import path from 'path';
import {
  NAKSHATRAS, TROPICAL_SIGNS, moonLongitude, nakshatraFromSidereal, siderealLongitude, tropicalSign,
} from './engine';

const TARAS = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyak', 'Sadhana', 'Naidhana', 'Mitra', 'Parama Mitra'] as const;

export function chandraBala(birthSign: string, daySign: string) {
  const from = (TROPICAL_SIGNS as readonly string[]).indexOf(birthSign);
  const to = (TROPICAL_SIGNS as readonly string[]).indexOf(daySign);
  if (from < 0 || to < 0) return null;
  const position = ((to - from + 12) % 12) + 1;
  const verdict = [1, 3, 6, 7, 10, 11].includes(position) ? 'supportive'
    : [2, 5, 9].includes(position) ? 'mixed'
    : position === 8 ? 'difficult (Chandrashtama)' : 'draining';
  return { position, verdict };
}

export function taraBala(birthNakshatra: string, dayNakshatra: string) {
  const from = (NAKSHATRAS as readonly string[]).indexOf(birthNakshatra);
  const to = (NAKSHATRAS as readonly string[]).indexOf(dayNakshatra);
  if (from < 0 || to < 0) return null;
  const number = (((to - from + 27) % 27) % 9) + 1;
  const verdict = [2, 4, 6, 8, 9].includes(number) ? 'supportive' : number === 1 ? 'mixed' : 'difficult';
  return { number, name: TARAS[number - 1], verdict };
}

let guide: string | null = null;
function dayGuide(): string {
  if (guide === null) {
    try { guide = fs.readFileSync(path.join(__dirname, '../../knowledge/day-guide.txt'), 'utf8'); } catch { guide = ''; }
  }
  return guide;
}

/** Both strengths for a moment in time, against the birth Moon sign and nakshatra. */
export function dayStrength(birth: { moonSign?: string | null; nakshatra?: string | null }, when: Date) {
  const lon = siderealLongitude(moonLongitude(when), when);
  return {
    chandra: birth.moonSign ? chandraBala(birth.moonSign, tropicalSign(lon)) : null,
    tara: birth.nakshatra ? taraBala(birth.nakshatra, nakshatraFromSidereal(lon).nakshatra) : null,
  };
}

/** Prompt block for a question about a particular day. `when` is the moment the day is judged at. */
export function describeDayForPrompt(
  birth: { moonSign?: string | null; nakshatra?: string | null }, when: Date, timezone: string,
): string {
  const lon = siderealLongitude(moonLongitude(when), when);
  const daySign = tropicalSign(lon);
  const dayNakshatra = nakshatraFromSidereal(lon).nakshatra;
  let weekday = '';
  try { weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: timezone }).format(when); } catch { /* unknown zone */ }
  const chandra = birth.moonSign ? chandraBala(birth.moonSign, daySign) : null;
  const tara = birth.nakshatra ? taraBala(birth.nakshatra, dayNakshatra) : null;
  const facts = [
    `The Moon that day is in ${daySign}, nakshatra ${dayNakshatra}${weekday ? `; the weekday is ${weekday}` : ''}.`,
    chandra ? `Chandra Bala from the birth Moon sign ${birth.moonSign}: position ${chandra.position}, ${chandra.verdict}.` : '',
    tara ? `Tara Bala from the birth nakshatra ${birth.nakshatra}: ${tara.number} ${tara.name}, ${tara.verdict}.` : '',
  ].filter(Boolean).join('\n');
  return `THE DAY AGAINST THIS PERSON'S BIRTH CHART (computed, use as given):\n${facts}\n` +
    `MANDATORY: your verdict must be based on the Chandra Bala AND Tara Bala results above, and you must mention both in everyday words (the Moon's position that day and the birth star), before the time window.` +
    (dayGuide() ? `\n\nHOW TO USE IT:\n${dayGuide()}` : '');
}
