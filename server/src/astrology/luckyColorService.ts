import { KundliPlanet, PlanetTransit, TropicalSign } from './engine';

/**
 * Deterministic, personalized "lucky colour" for a given calendar date and
 * birth chart - never invented by an LLM, never a plain date-hash (which
 * would give every user the same colour on the same day regardless of their
 * chart). Combines documented traditional Vedic associations:
 *  1. The weekday's ruling planet (same for everyone on that date).
 *  2. The user's own natal Moon sign's ruling planet, and (when a real
 *     ascendant is available) the ascendant sign's ruling planet - both
 *     genuinely personal to that user's actual computed chart.
 *  3. The real transiting Moon's sidereal sign for the selected date, and
 *     whether any classical planet is transiting its own exaltation sign
 *     that day - both genuinely date-dependent (change from day to day),
 *     unlike the three natal/weekday factors above.
 * Each contributing planet casts a weighted vote for its own traditional
 * colour; the highest-scoring colour wins. Two users with different Moon
 * signs get different results on the same weekday; the same user gets a
 * consistent result for the same date, and a genuinely different result on
 * a different date when the transiting factors change. This is a
 * transparent, documented scoring method, not a hidden/random one.
 *
 * Regression this fixes: an earlier version picked the winner by scanning
 * [moonRuler, ascendantRuler, weekdayRuler] in that fixed order and taking
 * the first with a score strictly greater than the running best (seeded at
 * -1). Since moonRuler was checked first and its own weight (2) could never
 * be strictly exceeded by the weekday ruler's weight (1) alone, the result
 * was effectively the user's natal Moon-sign ruler's colour FOREVER - never
 * varying by date, and landing on Mars/Red for anyone with Moon in
 * Aries/Scorpio on every single day. Fixed by giving real date-dependent
 * factors (transiting Moon sign, transit dignity) their own genuine votes
 * that can out-score the natal factors, and by picking the winner as a true
 * max over every planet that received any vote.
 */

type ColorPlanet = Exclude<KundliPlanet, 'Lagna'>;

const WEEKDAY_RULER: Record<number, ColorPlanet> = {
  0: 'Sun', 1: 'Moon', 2: 'Mars', 3: 'Mercury', 4: 'Jupiter', 5: 'Venus', 6: 'Saturn',
};

const SIGN_RULER: Record<TropicalSign, ColorPlanet> = {
  Aries: 'Mars', Taurus: 'Venus', Gemini: 'Mercury', Cancer: 'Moon', Leo: 'Sun', Virgo: 'Mercury',
  Libra: 'Venus', Scorpio: 'Mars', Sagittarius: 'Jupiter', Capricorn: 'Saturn', Aquarius: 'Saturn', Pisces: 'Jupiter',
};

/** Classical Vedic exaltation signs (uchcha) for the seven traditional
 * grahas - a planet transiting its own exaltation sign is traditionally at
 * its strongest. Documented, fixed astrological fact, not an invented
 * "strength calculation": https://en.wikipedia.org/wiki/Exaltation_(astrology) */
const EXALTATION_SIGN: Partial<Record<ColorPlanet, TropicalSign>> = {
  Sun: 'Aries', Moon: 'Taurus', Mars: 'Capricorn', Mercury: 'Virgo',
  Jupiter: 'Cancer', Venus: 'Pisces', Saturn: 'Libra',
};

/** Deterministic priority order used only to break exact vote ties - never
 * to pick a winner outright. Personal natal factors first, then the
 * date-dependent transit factors, then a fixed planet order as a final
 * tiebreak so the result never depends on Map/array iteration order. */
const CANONICAL_PLANET_ORDER: ColorPlanet[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];

/**
 * Practical, wearable CLOTHING colours per planet - 2-3 real shades each,
 * from the traditional planetary colour family but chosen to be things a
 * person would actually put on, not jewellery-only or decorative tones.
 * Gold (Sun's traditional colour) and plain "Red" (Mars's) are deliberately
 * excluded as PRIMARY picks here - gold reads as an accent/jewellery colour
 * rather than clothing, and plain red is the exact colour the reported bug
 * over-recommended; both are replaced with wearable shades from the same
 * traditional colour family (Sun -> warm earth tones, Mars -> coral/maroon/
 * burgundy reds) so the astrological association is preserved honestly
 * while the result stays something a user could realistically wear.
 *
 * Multiple shades per planet also give `pickShade` below a genuine, still
 * astrologically-honest way to vary the result day-to-day even when the
 * SAME planet keeps winning (e.g. a user whose Moon-sign ruler dominates
 * most days still gets different wearable shades of that planet's colour
 * family, not the literal same hex every time).
 */
const PLANET_COLORS: Record<ColorPlanet, { name: string; hex: string }[]> = {
  Sun: [{ name: 'Mustard', hex: '#D9A441' }, { name: 'Orange', hex: '#E08A3C' }, { name: 'Peach', hex: '#F2B38C' }],
  Moon: [{ name: 'Ivory', hex: '#F0EAD6' }, { name: 'White', hex: '#F5F5F0' }, { name: 'Cream', hex: '#F0E6C8' }],
  Mars: [{ name: 'Coral', hex: '#E0725A' }, { name: 'Maroon', hex: '#7A2E2E' }, { name: 'Burgundy', hex: '#6E1F3A' }],
  Mercury: [{ name: 'Emerald Green', hex: '#1E7A52' }, { name: 'Green', hex: '#4C9A6B' }, { name: 'Pastel Green', hex: '#A8D5BA' }],
  Jupiter: [{ name: 'Yellow', hex: '#E8D45C' }, { name: 'Mustard', hex: '#D9A441' }, { name: 'Beige', hex: '#D9C9A8' }],
  Venus: [{ name: 'Rose Pink', hex: '#E66C9C' }, { name: 'Pink', hex: '#F08DB5' }, { name: 'Lavender', hex: '#C9B8E8' }],
  Saturn: [{ name: 'Navy Blue', hex: '#1B2A4A' }, { name: 'Royal Blue', hex: '#2451A3' }, { name: 'Grey', hex: '#8B8FA4' }],
  Rahu: [{ name: 'Silver Grey', hex: '#B9BDC9' }, { name: 'Grey', hex: '#8B8FA4' }, { name: 'Brown', hex: '#6B4A3A' }],
  Ketu: [{ name: 'Burgundy', hex: '#6E1F3A' }, { name: 'Brown', hex: '#6B4A3A' }, { name: 'Maroon', hex: '#7A2E2E' }],
};

/**
 * Picks WHICH of a winning planet's wearable shades to use on this date -
 * not random, and not a plain rotation that would repeat identically every
 * N days regardless of the user's own chart. Uses the real transiting
 * Moon's exact sidereal degree (a different digit of it than the one used
 * for the planet-level tiebreak above, so the two don't move in lockstep)
 * as the starting point, then - per the product requirement that recently
 * -used colours should be a secondary tie-breaker, never a replacement for
 * the astrology - walks forward through that SAME planet's own wearable
 * shades (never a different planet's) to the first one not in
 * `recentColorNames`, wrapping around. If every one of that planet's
 * shades was recently used (the planet has genuinely dominated several
 * days running), the degree-based pick is used as-is - repetition is then
 * honest, not a bug, because there is nothing left to diversify into
 * without leaving the astrologically-correct planet's own colour family.
 */
function pickShade(planet: ColorPlanet, transitMoonLongitude: number | undefined, recentColorNames: string[] = []): { name: string; hex: string } {
  const shades = PLANET_COLORS[planet];
  const startIndex = transitMoonLongitude == null ? 0 : Math.floor(transitMoonLongitude * 10) % 10 % shades.length;
  for (let offset = 0; offset < shades.length; offset++) {
    const candidate = shades[(startIndex + offset) % shades.length];
    if (!recentColorNames.includes(candidate.name)) return candidate;
  }
  return shades[startIndex];
}

/** Exported so callers (the /daily cache-freshness check) can detect a
 * record computed by an older version of this algorithm and regenerate
 * instead of serving a result from a since-fixed bug under the new code. */
export const LUCKY_COLOR_METHOD_VERSION = 'weekday-moon-ascendant-transit-wearable-vote-2.1';

export interface LuckyColorResult {
  name: string;
  hex: string;
  /** Always 'wearable_clothing' - every name/hex pair in PLANET_COLORS is a
   * real clothing colour, never jewellery-only (gold) or a bare primary
   * hue (plain red) that reads badly as "wear ___ today" advice. */
  category: 'wearable_clothing';
  /** Short, honest explanation naming which real factor(s) were used. */
  reason: string;
  /** Explicit personalization level, so the UI/AI never implies a fuller
   * calculation happened than actually did (per the spec's own requirement
   * to be transparent about reduced personalization with incomplete data). */
  personalization: 'full' | 'moon-sign-only';
  methodVersion: typeof LUCKY_COLOR_METHOD_VERSION;
}

/**
 * `localDate` is "YYYY-MM-DD" (used only to derive the weekday - never a
 * random seed). `moonSignSidereal` is required (every birth profile with a
 * real birth date has one); `ascendantSign` is optional - omit it when the
 * exact birth time isn't on file (ascendant can't be computed without it),
 * and the result is still genuinely personalized by the Moon sign alone,
 * explicitly reported as `personalization: 'moon-sign-only'`. `transit` is
 * the real computed sky for `localDate` (its sidereal Moon sign and planet
 * placements) - optional only so existing natal-only callers/tests keep
 * working; every production call site has this and should pass it, since
 * it's the only source of genuine day-to-day variation.
 */
export function computeLuckyColor(
  localDate: string,
  moonSignSidereal: TropicalSign,
  ascendantSign?: TropicalSign | null,
  transit?: { moonSignSidereal: TropicalSign; moonSiderealLongitude?: number; planets: Pick<PlanetTransit, 'body' | 'signSidereal'>[] },
  recentColorNames: string[] = []
): LuckyColorResult {
  const dateMatch = localDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dateMatch) throw new Error(`computeLuckyColor: malformed localDate: ${localDate}`);
  // Noon UTC avoids any DST/timezone edge nudging the weekday across a date boundary.
  const weekday = new Date(`${localDate}T12:00:00Z`).getUTCDay();
  const weekdayRuler = WEEKDAY_RULER[weekday];
  const moonRuler = SIGN_RULER[moonSignSidereal];
  const ascendantRuler = ascendantSign ? SIGN_RULER[ascendantSign] : null;
  const transitMoonRuler = transit ? SIGN_RULER[transit.moonSignSidereal] : null;

  // Weighted votes. The two natal factors (Moon sign, ascendant) are the
  // strongest single contributors since they're what makes the result
  // personal to this user at all. The two transit factors (today's Moon
  // sign, today's exaltations) are weighted enough to genuinely change the
  // winner from date to date - that's the whole point of a DAILY colour -
  // without drowning out the natal factors on an average day.
  const votes = new Map<ColorPlanet, number>();
  const vote = (planet: ColorPlanet, weight: number) => votes.set(planet, (votes.get(planet) ?? 0) + weight);
  // Natal factors (3 each) stay the primary personal signal, but are
  // deliberately NOT given so much weight that the date-dependent factors
  // become powerless - that was the actual bug (see header comment): for
  // any user with no ascendant on file (birth time unknown - a large,
  // common slice of real profiles), the weekday ruler alone could
  // mathematically never equal or exceed the Moon ruler's weight, so the
  // result was permanently frozen to their Moon-sign ruler's colour,
  // regardless of date. Giving the weekday ruler and the real transiting
  // Moon ruler 2 each means their combination (4, when they coincide) CAN
  // outweigh a lone natal factor (3) - so a moon-only user's colour is
  // genuinely capable of changing from date to date, not just in theory.
  vote(moonRuler, 3);
  if (ascendantRuler) vote(ascendantRuler, 3);
  vote(weekdayRuler, 2);
  if (transitMoonRuler) vote(transitMoonRuler, 2);
  if (transit) {
    for (const p of transit.planets) {
      const exaltSign = EXALTATION_SIGN[p.body as ColorPlanet];
      if (exaltSign && p.signSidereal === exaltSign) vote(p.body as ColorPlanet, 2);
    }
  }

  // True max over every planet that received a vote - not a scan of a
  // fixed short-list - so a transit-only contributor (e.g. a planet
  // exalted today that isn't anyone's natal ruler) can still win.
  //
  // Regression this fixes: an earlier version broke every tie with a FIXED
  // priority (moon ruler always first), which meant that whenever a user's
  // natal Moon ruler and ascendant ruler happened to tie (the single most
  // common case, since both get the same flat weight, and weekday/transit
  // often don't add enough to separate them), the SAME planet won every
  // single time - e.g. a user with Moon in Scorpio and Ascendant in Leo got
  // Mars/Red on every date where neither the weekday nor the transiting
  // Moon broke the Mars/Sun tie, which was most dates. Ties are now broken
  // using the real transiting Moon's exact sidereal degree that day (not
  // just its sign) - genuine astronomical data that changes daily, giving
  // every tied candidate a real, date-dependent, non-arbitrary chance to
  // win, instead of permanently favoring one fixed planet.
  let winner: ColorPlanet;
  const maxScore = Math.max(...votes.values());
  const tied = [...votes.keys()].filter((p) => votes.get(p) === maxScore).sort(); // sort() -> deterministic regardless of Map insertion order
  if (tied.length === 1) {
    winner = tied[0];
  } else if (transit?.moonSiderealLongitude != null) {
    const degreeIndex = Math.floor(transit.moonSiderealLongitude) % tied.length;
    // Among genuinely tied candidates only (never a lower-scoring one),
    // prefer whichever still has a wearable shade not recently used -
    // "recent recommendations as a secondary tie-breaker, never a
    // replacement for astrology" per the product requirement. Rotation
    // still starts from the real degree-based index, so which tied planet
    // is checked first still varies by date rather than always trying the
    // same one first.
    const rotatedTied = tied.map((_, i) => tied[(degreeIndex + i) % tied.length]);
    winner = rotatedTied.find((p) => PLANET_COLORS[p].some((shade) => !recentColorNames.includes(shade.name))) ?? tied[degreeIndex];
  } else {
    // No real transit degree available (natal-only call, e.g. a test that
    // doesn't pass `transit`) - fall back to a fixed, documented priority
    // so the result is still deterministic, just without the day-to-day
    // fairness the degree-based tiebreak gives when transit data exists.
    const fallbackOrder: ColorPlanet[] = [moonRuler, ...(ascendantRuler ? [ascendantRuler] : []), weekdayRuler, ...CANONICAL_PLANET_ORDER];
    winner = fallbackOrder.find((p) => tied.includes(p)) ?? tied[0];
  }

  const color = pickShade(winner, transit?.moonSiderealLongitude, recentColorNames);
  const reasonParts = [`your Moon sign ${moonSignSidereal} (ruled by ${moonRuler})`];
  if (ascendantRuler) reasonParts.push(`your ascendant ${ascendantSign} (ruled by ${ascendantRuler})`);
  reasonParts.push(`today's ruling planet ${weekdayRuler}`);
  if (transitMoonRuler) reasonParts.push(`today's transiting Moon in ${transit!.moonSignSidereal} (ruled by ${transitMoonRuler})`);

  return {
    name: color.name,
    hex: color.hex,
    category: 'wearable_clothing',
    reason: `Chosen from ${reasonParts.join(', ')} - ${winner} came out strongest for you today.`,
    personalization: ascendantRuler ? 'full' : 'moon-sign-only',
    methodVersion: LUCKY_COLOR_METHOD_VERSION,
  };
}
