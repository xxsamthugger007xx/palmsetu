import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { color, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { astrologyApi } from '../../services/astrologyApi';
import { triggerAccountRequired } from '../../services/apiRequest';
import { useAuth } from '../../context/AuthContext';
import { DailyHoroscope } from '../../types/astrology';
import { formatLongDate, parseLocalDateString, sevenDayRange } from '../../utils/formatDate';
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// The server's `summary` is a full multi-sentence paragraph (meant for the
// detail screen) - the home card only has room for a one-line headline, so
// take just its first sentence rather than truncating mid-word/mid-thought.
function oneLineSummary(summary: string): string {
  const firstSentence = summary.match(/^[^.!?]*[.!?]/)?.[0]?.trim();
  return firstSentence || summary;
}

/** Home card showing a 7-day horoscope strip (colour/number/short message
 * for whichever day is selected) plus today's career/relationships/energy
 * guidance. Tapping a date fetches and shows THAT day's result in-place;
 * "Read Full Day" opens the full detail screen for the selected date. */
export function DailyGuidanceCard({ dailyHoroscope }: { dailyHoroscope: DailyHoroscope | null }) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { isGuest } = useAuth();
  const todayLocalDate = astrologyApi.todayLocalDate();

  const [selectedDate, setSelectedDate] = useState(todayLocalDate);
  // All 7 visible days, fetched ONCE in a single request - keyed by
  // localDate so switching days is a plain local lookup, never a network
  // call. This is the actual fix for slow date-switching: the old version
  // fetched each day on-demand (triggering a fresh AI generation the first
  // time any given date was tapped), so picking a new date could take
  // several seconds. Now every day the strip can show is already loaded by
  // the time the user can tap one.
  const [week, setWeek] = useState<Record<string, DailyHoroscope> | null>(null);
  const [weekLoadFailed, setWeekLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // The daily-guidance preview itself is open to guests who've already
    // entered birth details during onboarding - only "Read Full Day" (below)
    // gates on having a real account. `silent` here just means "don't treat
    // this background peek as the moment to show a login sheet if the
    // server ever did reject it" - it's not expected to for this endpoint.
    astrologyApi.getDailyWeek(todayLocalDate, undefined, { silent: true })
      .then((res) => {
        if (cancelled) return;
        setWeek(Object.fromEntries(res.days.map((d) => [d.localDate, d])));
      })
      .catch(() => { if (!cancelled) setWeekLoadFailed(true); });
    return () => { cancelled = true; };
  }, [todayLocalDate]);

  // Today's own slot prefers the live `dailyHoroscope` prop (HomeScreen's
  // own load, which this card has always shown for "today") over the week
  // batch's copy of the same date - they should normally agree, but this
  // keeps today's card in sync with HomeScreen's own loading/retry state
  // rather than introducing a second, possibly-stale source of truth for it.
  const shown = selectedDate === todayLocalDate ? (dailyHoroscope ?? week?.[todayLocalDate] ?? null) : week?.[selectedDate] ?? null;
  // Still waiting while the week hasn't arrived - including for today, so the card never claims there is nothing yet.
  const dayLoading = !shown && !week && !weekLoadFailed;

  // Purely local - no async, no network, no loading state. Every day's data
  // was already fetched by the effect above.
  const selectDay = (date: string) => setSelectedDate(date);

  return (
    <Card elevated style={{ marginBottom: spacing.sm, backgroundColor: 'transparent', borderColor: color.border }}>
      <View style={styles.cardHeaderRow}>
        <Text variant="label" tone="accent">{t('home.dailyGuidanceTitle')}</Text>
        {shown && <Text variant="caption" tone="muted">{formatLongDate(shown.localDate)}</Text>}
      </View>

      <View style={styles.dayRow}>
        {sevenDayRange(todayLocalDate).map((d) => {
          const isSelected = d === selectedDate;
          const isToday = d === todayLocalDate;
          const dayNum = parseLocalDateString(d).getDate();
          const weekdayLetter = WEEKDAY_LETTERS[parseLocalDateString(d).getDay()];
          return (
            <Pressable key={d} accessibilityRole="button" onPress={() => selectDay(d)} style={styles.dayColumn}>
              <Text variant="caption" tone={isToday ? 'accent' : 'muted'} weight={isToday ? 'semibold' : 'regular'} style={{ marginBottom: 6 }}>
                {isToday ? t('home.todayLabel', 'TODAY') : weekdayLetter}
              </Text>
              <View style={[styles.dayCircle, isToday && styles.dayCircleToday, isSelected && !isToday && styles.dayCircleSelected]}>
                <Text
                  variant={isToday ? 'body' : 'bodySm'}
                  weight={isSelected || isToday ? 'semibold' : 'regular'}
                  style={isSelected && !isToday ? { color: color.onPrimary } : undefined}
                >
                  {dayNum}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {dayLoading ? (
        <ActivityIndicator color={color.accent} style={{ marginVertical: spacing.lg }} />
      ) : shown ? (
        <>
          <Text variant="body" weight="semibold" style={{ marginTop: spacing.lg, textAlign: 'center' }}>
            {oneLineSummary(shown.summary)}
          </Text>

          {shown.luckyColor && shown.numerology && (
            <View style={[styles.luckyPill, { alignSelf: 'center' }]}>
              <View style={[styles.colorSwatch, { backgroundColor: shown.luckyColor.hex }]} />
              <Text variant="bodySm" tone="secondary">
                {t('home.wearColor', 'Wear {{color}}', { color: shown.luckyColor.name })}
              </Text>
              <View style={styles.luckyDivider} />
              <Text variant="bodySm" tone="secondary">
                {t('home.luckyNumberLabel', 'Lucky No.')}{' '}
                <Text variant="bodySm" weight="semibold">{shown.numerology.luckyNumber}</Text>
              </Text>
            </View>
          )}

          <Button
            label={t('home.readFullDay', 'Read Full Day')}
            icon={ChevronRight}
            variant="secondary"
            style={{ marginTop: spacing.lg, alignSelf: 'center' }}
            onPress={() => {
              // The preview above is free; opening the full detail screen is
              // the actual "use the feature" moment that needs a real account.
              if (isGuest) { triggerAccountRequired(); return; }
              navigation.navigate('DailyHoroscope', { localDate: selectedDate });
            }}
          />
        </>
      ) : (
        <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.sm }}>
          {t('home.dailyGuidanceUnavailable')}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
  },
  dayColumn: {
    alignItems: 'center',
  },
  dayCircle: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: color.accentBorder, backgroundColor: color.surface,
  },
  dayCircleSelected: {
    backgroundColor: color.primary, borderColor: color.primary,
  },
  dayCircleToday: {
    width: 56, height: 56, borderRadius: 28,
    borderWidth: 3, borderColor: color.accent, backgroundColor: color.surface,
  },
  luckyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.accentBorder,
    backgroundColor: color.accentMuted,
  },
  luckyDivider: {
    width: 1,
    height: 16,
    backgroundColor: color.accentBorder,
  },
  colorSwatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
});
