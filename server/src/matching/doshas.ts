import { MatchChartFacts, DoshaResult } from './types';
import { rashiDistance, NADI_BY_NAKSHATRA_INDEX, BHAKOOT_BAD_DISTANCES } from './gunaMilan';

const MANGAL_DOSHA_HOUSES = new Set([1, 2, 4, 7, 8, 12]);
// Mars' own signs (Aries, Scorpio) and exaltation sign (Capricorn) - a Mars
// placed there in an otherwise-dosha house is traditionally considered
// cancelled/weakened. Documented simplification: many further cancellation
// rules exist across traditions (aspects from Jupiter, specific lagna
// exceptions, etc.); only this commonly-cited sign-based exception is
// implemented, named explicitly so it is not mistaken for the full
// traditional exception list.
const MARS_CANCELLATION_SIGN_INDEXES = new Set([0, 7, 9]); // Aries=0, Scorpio=7, Capricorn=9

interface MangalDoshaCheck {
  present: boolean;
  basis: string;
}

export function checkMangalDoshaForProfile(facts: MatchChartFacts): MangalDoshaCheck {
  const marsSignIndex = Math.floor(facts.planetLongitudes.Mars / 30);

  if (facts.fullChartAvailable && facts.houses) {
    const marsHouse = facts.houses.placements.Mars.house;
    const inDoshaHouse = MANGAL_DOSHA_HOUSES.has(marsHouse);
    const cancelled = inDoshaHouse && MARS_CANCELLATION_SIGN_INDEXES.has(marsSignIndex);
    return {
      present: inDoshaHouse && !cancelled,
      basis: inDoshaHouse
        ? `Mars in house ${marsHouse} from the Ascendant${cancelled ? ' (cancelled: Mars is in its own/exaltation sign)' : ' - Mangal Dosha present'}`
        : `Mars in house ${marsHouse} from the Ascendant - not a Mangal Dosha house`,
    };
  }

  // Without a full chart (birth time and/or coordinates missing), the
  // ascendant-based check is unavailable. Fall back to the house-from-Moon
  // variant of the same traditional check, which only needs Mars' and the
  // Moon's sidereal sign (both available without an exact birth time,
  // though less precise near a sign boundary if the time is unknown).
  const moonSignIndex = facts.moonSignIndex;
  const houseFromMoon = rashiDistance(moonSignIndex, marsSignIndex);
  const inDoshaHouse = MANGAL_DOSHA_HOUSES.has(houseFromMoon);
  const cancelled = inDoshaHouse && MARS_CANCELLATION_SIGN_INDEXES.has(marsSignIndex);
  return {
    present: inDoshaHouse && !cancelled,
    basis: inDoshaHouse
      ? `Mars in house ${houseFromMoon} from the Moon (ascendant unavailable - exact birth time/location not on file)${cancelled ? ' (cancelled: Mars is in its own/exaltation sign)' : ' - Mangal Dosha present'}`
      : `Mars in house ${houseFromMoon} from the Moon (ascendant unavailable) - not a Mangal Dosha house`,
  };
}

export function mangalDosha(a: MatchChartFacts, b: MatchChartFacts): DoshaResult {
  const ra = checkMangalDoshaForProfile(a);
  const rb = checkMangalDoshaForProfile(b);
  // Standard cancellation rule: if BOTH partners have Mangal Dosha, the
  // dosha is traditionally considered cancelled between this specific pair.
  const bothHaveDosha = ra.present && rb.present;
  return {
    name: 'Mangal Dosha',
    presence: (ra.present || rb.present) && !bothHaveDosha,
    severity: ra.present && rb.present ? undefined : (ra.present || rb.present ? 'moderate' : undefined),
    perProfile: {
      profileA: ra.basis,
      profileB: rb.basis + (bothHaveDosha ? ' (mutual Mangal Dosha - traditionally considered cancelled between this pair)' : ''),
    },
    basis: bothHaveDosha
      ? 'Both partners have individual Mangal Dosha placements, which traditionally cancels the dosha between them.'
      : ra.present
        ? 'Profile A has an individual Mangal Dosha placement.'
        : rb.present
          ? 'Profile B has an individual Mangal Dosha placement.'
          : 'Neither partner has a Mangal Dosha placement.',
  };
}

export function nadiDosha(a: MatchChartFacts, b: MatchChartFacts): DoshaResult {
  const na = NADI_BY_NAKSHATRA_INDEX[a.moonNakshatraIndex];
  const nb = NADI_BY_NAKSHATRA_INDEX[b.moonNakshatraIndex];
  const present = na === nb;
  return {
    name: 'Nadi Dosha',
    presence: present,
    severity: present ? 'high' : undefined,
    perProfile: { profileA: `${na} Nadi (${a.moonNakshatra})`, profileB: `${nb} Nadi (${b.moonNakshatra})` },
    basis: present
      ? 'Both partners share the same Nadi classification (reuses the Nadi koota rule from Guna Milan).'
      : 'Partners have different Nadi classifications - no Nadi Dosha.',
  };
}

export function bhakootDosha(a: MatchChartFacts, b: MatchChartFacts): DoshaResult {
  const dAB = rashiDistance(a.moonSignIndex, b.moonSignIndex);
  const dBA = rashiDistance(b.moonSignIndex, a.moonSignIndex);
  const present = BHAKOOT_BAD_DISTANCES.has(dAB) || BHAKOOT_BAD_DISTANCES.has(dBA);
  return {
    name: 'Bhakoot Dosha',
    presence: present,
    severity: present ? 'moderate' : undefined,
    perProfile: { profileA: `Moon sign ${a.moonSign}`, profileB: `Moon sign ${b.moonSign}` },
    basis: present
      ? `Moon-sign distance of ${dAB}/${dBA} falls in an inauspicious 2-12, 5-9, or 6-8 Bhakoot pair (reuses the Bhakoot koota distance rule from Guna Milan).`
      : 'Moon-sign distance is not one of the inauspicious Bhakoot pairs.',
  };
}

/**
 * Mrityu Shadashtak Dosha: one partner's Moon sign is the 6th or 8th sign
 * counted from the other's. This is its own named traditional check,
 * documented here as conceptually overlapping with (but distinct from) the
 * Bhakoot koota's 6-8 inauspicious-distance rule above - both read the same
 * underlying 6/8 Moon-sign distance, just under separate traditional names.
 */
export function mrityuShadashtakDosha(a: MatchChartFacts, b: MatchChartFacts): DoshaResult {
  const dAB = rashiDistance(a.moonSignIndex, b.moonSignIndex);
  const dBA = rashiDistance(b.moonSignIndex, a.moonSignIndex);
  const present = dAB === 6 || dAB === 8 || dBA === 6 || dBA === 8;
  return {
    name: 'Mrityu Shadashtak Dosha',
    presence: present,
    severity: present ? 'high' : undefined,
    perProfile: { profileA: `Moon sign ${a.moonSign}`, profileB: `Moon sign ${b.moonSign}` },
    basis: present
      ? `One partner's Moon sign is the 6th or 8th sign from the other's (distance A->B=${dAB}, B->A=${dBA}).`
      : "Neither partner's Moon sign is 6th or 8th from the other's.",
  };
}

export function calculateDoshas(a: MatchChartFacts, b: MatchChartFacts): DoshaResult[] {
  return [mangalDosha(a, b), nadiDosha(a, b), bhakootDosha(a, b), mrityuShadashtakDosha(a, b)];
}
