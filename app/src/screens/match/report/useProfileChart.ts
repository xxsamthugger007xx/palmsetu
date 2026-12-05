import { useEffect, useState } from 'react';
import { kundliApi } from '../../../services/kundliApi';
import { KundliChartData } from '../../../types/kundli';
import { asApiError } from '../../../services/apiRequest';
import { MatchProfile } from '../../../services/matchingApi';

export type ChartLoadState =
  | { status: 'loading' }
  | { status: 'unavailable'; reason: string }
  | { status: 'ready'; data: KundliChartData };

/**
 * Resolves the signed-in user's own natal chart (Ascendant + 12-house
 * placements). MatchCalculationResult never carries this - only the
 * internal matching engine sees whole-sign houses - so this reuses the
 * real, already-built Kundli feature instead of a new computation: first
 * checking the user's own chart history (GET /astrology/kundli, same
 * store KundliResultScreen reads) so viewing a report never re-spends a
 * free-tier generation slot, and only calling POST /astrology/kundli as a
 * fallback when no self chart exists yet at all. Shared by
 * UserDetailsSection (Vedic Sun sign + Ascendant) and BirthChartsSection
 * (the diamond diagram) so the fetch/create only ever happens once.
 */
export function useSelfChart(birthTimeKnown: boolean, unavailableReason: string): ChartLoadState {
  const [state, setState] = useState<ChartLoadState>({ status: 'loading' });

  useEffect(() => {
    if (!birthTimeKnown) {
      setState({ status: 'unavailable', reason: unavailableReason });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const history = await kundliApi.getHistory();
        const existing = history.items.find((c) => c.subject === 'self');
        if (existing) {
          if (!cancelled) setState({ status: 'ready', data: existing.chart });
          return;
        }
        const created = await kundliApi.create({ style: 'northIndia', subject: 'self' });
        if (!cancelled) setState({ status: 'ready', data: created.chart });
      } catch (e) {
        if (!cancelled) setState({ status: 'unavailable', reason: asApiError(e).message });
      }
    })();
    return () => { cancelled = true; };
  }, [birthTimeKnown, unavailableReason]);

  return state;
}

/**
 * Same idea for the second profile ("other" subject) - checked against
 * history first by name+birth date so repeat views of the same report
 * never trigger a new (premium-gated) generation. If this profile's exact
 * birth time or coordinates aren't on file, this never calls the API at
 * all (same honest "unavailable" convention as Bhava Milan).
 */
export function useOtherChart(profile: MatchProfile | null, name: string, profileUnresolvedReason: string, needsBirthTimeReason: string): ChartLoadState {
  const [state, setState] = useState<ChartLoadState>({ status: 'loading' });

  useEffect(() => {
    if (!profile) {
      setState({ status: 'unavailable', reason: profileUnresolvedReason });
      return;
    }
    if (!profile.birthTimeKnown || !profile.birthTime || profile.birthLatitude == null || profile.birthLongitude == null) {
      setState({ status: 'unavailable', reason: needsBirthTimeReason });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const history = await kundliApi.getHistory();
        const existing = history.items.find(
          (c) => c.subject === 'other' && c.subjectName === name && c.birthDate === profile.birthDate,
        );
        if (existing) {
          if (!cancelled) setState({ status: 'ready', data: existing.chart });
          return;
        }
        const created = await kundliApi.create({
          style: 'northIndia',
          subject: 'other',
          subjectName: name,
          birthDate: profile.birthDate,
          birthTime: profile.birthTime!,
          latitude: profile.birthLatitude!,
          longitude: profile.birthLongitude!,
          timezone: profile.timezone,
        });
        if (!cancelled) setState({ status: 'ready', data: created.chart });
      } catch (e) {
        if (!cancelled) setState({ status: 'unavailable', reason: asApiError(e).message });
      }
    })();
    return () => { cancelled = true; };
  }, [profile, name, profileUnresolvedReason, needsBirthTimeReason]);

  return state;
}
