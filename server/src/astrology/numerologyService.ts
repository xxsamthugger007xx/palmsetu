/**
 * Personal-day numerology (Pythagorean method): Personal Year -> Personal
 * Month -> Personal Day, derived from the user's real birth date and the
 * selected calendar date. Deterministic, pure arithmetic - never invented,
 * never asked of the AI, and genuinely personalized (two users with
 * different birth dates get different numbers on the same calendar day).
 *
 * Digit-reduction convention used consistently throughout: reduce every sum
 * to a single digit 1-9. Master numbers (11/22/33) are NOT preserved - this
 * app shows one simple daily number to end users, not a full numerology
 * reading, so a single consistent reduction rule (always reduce to 1-9)
 * avoids the exact inconsistency the spec calls out ("do not preserve master
 * numbers in some calculations and reduce them in others").
 */

function digitSum(n: number): number {
  return String(Math.abs(n)).split('').reduce((sum, d) => sum + Number(d), 0);
}

function reduceToSingleDigit(n: number): number {
  let value = n;
  while (value > 9) value = digitSum(value);
  return value;
}

export interface PersonalNumerology {
  personalYear: number;
  personalMonth: number;
  personalDay: number;
  /** The number actually shown to the user as "today's lucky number" - see
   * `computeLuckyNumber` below for why this is not simply `personalDay`. */
  luckyNumber: number;
  /** Version tag stored alongside results so a future change to the method
   * can be detected and old cached results regenerated, per the same
   * versioning convention used elsewhere in this codebase (ENGINE_VERSION,
   * contentVersion, etc.). */
  methodVersion: 'pythagorean-personal-day-nakshatra-blend-1.1';
}

/**
 * `birthDate` and `selectedDate` are both "YYYY-MM-DD". Throws on malformed
 * input rather than silently returning a wrong number - callers must have
 * already validated the date strings (both routes in this app already
 * validate with a regex before this is ever called).
 */
export function computePersonalDay(birthDate: string, selectedDate: string): { personalYear: number; personalMonth: number; personalDay: number } {
  const birthMatch = birthDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const selectedMatch = selectedDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!birthMatch || !selectedMatch) {
    throw new Error(`computePersonalDay: malformed date(s): birthDate=${birthDate} selectedDate=${selectedDate}`);
  }
  const birthDay = Number(birthMatch[3]);
  const birthMonth = Number(birthMatch[2]);
  const selectedYear = Number(selectedMatch[1]);
  const selectedMonth = Number(selectedMatch[2]);
  const selectedDay = Number(selectedMatch[3]);

  // Personal Year: birth day + birth month + digits of the selected year.
  const personalYear = reduceToSingleDigit(digitSum(birthDay) + digitSum(birthMonth) + digitSum(selectedYear));
  // Personal Month: Personal Year + selected month.
  const personalMonth = reduceToSingleDigit(personalYear + digitSum(selectedMonth));
  // Personal Day: Personal Month + selected day.
  const personalDay = reduceToSingleDigit(personalMonth + digitSum(selectedDay));
  return { personalYear, personalMonth, personalDay };
}

/**
 * The Personal Day number, by its own standard Pythagorean definition,
 * increases by exactly 1 on each successive calendar day (wrapping 9->1) -
 * that's mathematically inherent to "Personal Month + that day's digit",
 * not a bug. Shown on its own across a 7-day strip, it reads as an obvious
 * counter rather than a calculated result.
 *
 * `luckyNumber` is the actual value shown to the user, blending the real
 * Personal Day with a second, independently-varying real factor: the
 * transiting Moon's nakshatra index (1-27) for the selected date. The
 * Moon changes nakshatra roughly every 1.0 day but NOT on a clean
 * once-per-calendar-day schedule (nakshatra transits happen at whatever
 * time of day the Moon's sidereal longitude crosses the boundary, and the
 * Moon's angular speed varies through its elliptical orbit) - so this
 * factor does not march in lockstep with the calendar day the way
 * Personal Day alone does, breaking the "obviously sequential" pattern
 * while still being a real, documented, deterministic astronomical input
 * (never invented, never random). This is a genuinely combined
 * numerology+astrology value, not numerology alone - exactly the kind of
 * blend many real "daily lucky number" numerology-astrology systems use.
 */
export function computeLuckyNumber(personalDay: number, moonNakshatraIndex1to27: number): number {
  return reduceToSingleDigit(personalDay + digitSum(moonNakshatraIndex1to27));
}

/**
 * `moonNakshatraIndex1to27` is the transiting Moon's real nakshatra index
 * for `selectedDate` (1-27) - callers pass `NAKSHATRAS.indexOf(transit.moonNakshatra) + 1`.
 */
export function computePersonalNumerology(birthDate: string, selectedDate: string, moonNakshatraIndex1to27: number): PersonalNumerology {
  const { personalYear, personalMonth, personalDay } = computePersonalDay(birthDate, selectedDate);
  const luckyNumber = computeLuckyNumber(personalDay, moonNakshatraIndex1to27);
  return { personalYear, personalMonth, personalDay, luckyNumber, methodVersion: 'pythagorean-personal-day-nakshatra-blend-1.1' };
}
