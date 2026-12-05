import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/TextInput';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, ChevronDown, ChevronUp, Info } from 'lucide-react-native';
import { PageContainer } from '../../components/PageContainer';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { Button, IconButton } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { FadeDivider } from '../../components/FadeDivider';
import { ZodiacWheel } from '../../components/ZodiacWheel';
import { color, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { astrologyApi } from '../../services/astrologyApi';
import { DailyHoroscope } from '../../types/astrology';
import { formatLongDate, sevenDayRange } from '../../utils/formatDate';
import { useTranslation } from 'react-i18next';

import { asApiError } from '../../services/apiRequest';
import { ListSkeleton } from '../../components/ListSkeleton';
type LoadState = 'loading' | 'ready' | 'failed' | 'error';

export function DailyHoroscopeScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'DailyHoroscope'>>();
  const { localDate } = route.params;
  // The day strip always shows TODAY -3..+3 - fixed, never re-centered on
  // whichever date happens to be selected. The old version called
  // sevenDayRange(localDate), so every tap shifted the whole strip to
  // re-center on the newly tapped date, and each tap re-fetched that one
  // date individually (a fresh AI generation the first time any given date
  // was opened) - both the "dates don't load anywhere" feel and the
  // shifting-strip confusion traced back to that. Now the whole week is
  // fetched ONCE and switching is a local lookup, same fix already applied
  // to the homepage's own 7-day card.
  const todayLocalDate = astrologyApi.todayLocalDate();

  const [week, setWeek] = useState<Record<string, DailyHoroscope> | null>(null);
  const [weekLoadFailed, setWeekLoadFailed] = useState(false);
  const [explanationOpen, setExplanationOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answers, setAnswers] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const loadWeek = () => {
    astrologyApi.getDailyWeek(todayLocalDate)
      .then((res) => setWeek(Object.fromEntries(res.days.map((d) => [d.localDate, d]))))
      .catch(() => setWeekLoadFailed(true));
  };

  useEffect(() => { loadWeek(); }, [todayLocalDate]);

  // `localDate` can in principle be a date outside today's +-3 window (e.g.
  // a deep link or a future entry point this screen doesn't control) - the
  // batch above won't contain it, so fall back to fetching just that one
  // date rather than showing a false "failed to load".
  const [fallbackDaily, setFallbackDaily] = useState<DailyHoroscope | null>(null);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const needsFallback = !!week && !week[localDate];
  const loadFallback = () => astrologyApi.getDaily(localDate)
    .then((res) => { setFallbackDaily(res); setFallbackFailed(false); })
    .catch(() => setFallbackFailed(true));
  useEffect(() => {
    if (needsFallback) loadFallback();
  }, [needsFallback, localDate]);

  const daily = week?.[localDate] ?? fallbackDaily;
  const state: LoadState = !week && !weekLoadFailed ? 'loading'
    : needsFallback && !fallbackDaily && !fallbackFailed ? 'loading'
    : !daily ? 'error'
    : daily.generationStatus === 'failed' ? 'failed'
    : 'ready';
  const load = needsFallback ? loadFallback : loadWeek;

  const handleRetry = async () => {
    if (!daily) return;
    setRetrying(true);
    try {
      const res = await astrologyApi.retryDaily(localDate);
      if (needsFallback) setFallbackDaily(res);
      else setWeek((prev) => (prev ? { ...prev, [localDate]: res } : prev));
    } catch {
      // leave the failed state showing - the retry button stays available
    } finally {
      setRetrying(false);
    }
  };

  const handleAsk = async () => {
    if (!daily || !question.trim()) return;
    setAsking(true);
    try {
      const res = await astrologyApi.askFollowup(daily.id, question.trim());
      setAnswers((prev) => [...prev, `Q: ${question.trim()}\n\n${res.answer}`]);
      setQuestion('');
    } catch (__err) {
      const err = asApiError(__err);
      setAnswers((prev) => [...prev, `Couldn't get a response: ${err.message ?? 'please try again.'}`]);
    } finally {
      setAsking(false);
    }
  };

  if (state === 'loading') {
    return <PageContainer><ListSkeleton rows={3} /></PageContainer>;
  }

  if (state === 'error' || !daily) {
    return (
      <PageContainer>
        <EmptyState icon={Info} title={t('ui.DailyHoroscopeScreen.couldnTLoadThisReading')} actionLabel={t('ui.AstrologyLandingScreen.retry')} onAction={load} />
      </PageContainer>
    );
  }

  if (state === 'failed') {
    return (
      <PageContainer>
        <EmptyState
          icon={Info}
          title={t('ui.DailyHoroscopeScreen.generationDidnTComplete')}
          description={t('ui.DailyHoroscopeScreen.weCouldnTFinishGenerating')}
          actionLabel={t('ui.DailyHoroscopeScreen.retryGeneration')}
          onAction={handleRetry}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer onRefresh={load}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />
        <Text variant="caption" tone="muted">{formatLongDate(daily.localDate)}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm }} contentContainerStyle={{ gap: spacing.xs }}>
        {sevenDayRange(todayLocalDate).map((d) => {
          const isSelected = d === localDate;
          const dayNum = new Date(`${d}T12:00:00Z`).getUTCDate();
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              onPress={() => navigation.setParams({ localDate: d })}
              style={[styles.dayChip, isSelected && styles.dayChipSelected]}
            >
              <Text variant="caption" tone={isSelected ? undefined : 'muted'} style={isSelected ? { color: color.onPrimary } : undefined}>
                {dayNum}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text variant="title" weight="semibold" style={{ marginTop: spacing.md }}>{daily.dailyTheme}</Text>
      <Text variant="caption" tone="muted" style={{ marginTop: 2, marginBottom: spacing.lg }}>
        {daily.astrologySystem === 'vedic' ? 'Vedic' : 'Western'} · {daily.dataCompleteness === 'partial' ? 'Based on birth date only' : 'Full birth data'}
      </Text>

      <Card elevated style={{ alignItems: 'center', marginBottom: spacing.sm }}>
        <ZodiacWheel
          size={200}
          points={daily.transitContext.planets.map((p) => ({
            label: p.body,
            sign: daily.astrologySystem === 'vedic' ? p.signSidereal : p.sign,
          }))}
        />
        <FadeDivider style={{ marginVertical: spacing.md }} />
        <View style={{ width: '100%' }}>
          {daily.transitContext.planets.map((p) => (
            <View key={p.body} style={styles.transitRow}>
              <Text variant="bodySm" tone="secondary" style={{ flex: 1 }}>{p.body}</Text>
              <Text variant="bodySm" weight="semibold" style={{ flex: 1, fontVariant: ['tabular-nums'] }}>
                {daily.astrologySystem === 'vedic' ? p.signSidereal : p.sign}
              </Text>
              <Text variant="bodySm" tone="muted" style={{ flex: 1, fontVariant: ['tabular-nums'], textAlign: 'right' }}>
                {(daily.astrologySystem === 'vedic' ? p.longitudeSidereal : p.longitude).toFixed(1)}° {p.retrograde ? 'R' : ''}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Section title={t('ui.DailyHoroscopeScreen.yourDayAtAGlance')}><Text variant="bodySm" tone="secondary">{daily.summary}</Text></Section>

      <Section title={t('ui.DailyHoroscopeScreen.todaySFocus')}>
        <Text variant="bodySm" tone="secondary">{daily.focus.priority}</Text>
        <Text variant="bodySm" tone="accent" style={{ marginTop: spacing.xs }}>{daily.focus.action}</Text>
      </Section>

      <Section title={t('ui.DailyHoroscopeScreen.careerProductivity')}><Text variant="bodySm" tone="secondary">{daily.careerGuidance}</Text></Section>
      <Section title={t('ui.DailyHoroscopeScreen.loveRelationships')}><Text variant="bodySm" tone="secondary">{daily.relationshipGuidance}</Text></Section>
      <Section title={t('ui.DailyHoroscopeScreen.moodSelfCare')}><Text variant="bodySm" tone="secondary">{daily.selfCarePrompt}</Text></Section>

      <Section title={t('ui.DailyHoroscopeScreen.whatToDoToday')}>
        {daily.doSuggestions.map((s) => <Text key={s} variant="bodySm" tone="secondary" style={{ marginBottom: 4 }}>• {s}</Text>)}
      </Section>

      <Section title={t('ui.DailyHoroscopeScreen.whatToBeMindfulOf')}>
        {daily.mindfulOfSuggestions.map((s) => <Text key={s} variant="bodySm" tone="secondary" style={{ marginBottom: 4 }}>• {s}</Text>)}
      </Section>

      {daily.luckyColor && (
      <Card style={{ marginBottom: spacing.sm, flexDirection: 'row' }}>
        <View style={{ flex: 1 }}>
          <Text variant="label" tone="muted" style={{ marginBottom: spacing.xs }}>{t('ui.DailyHoroscopeScreen.luckyColour', 'LUCKY COLOUR').toUpperCase()}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <View style={[styles.colorSwatchLarge, { backgroundColor: daily.luckyColor.hex }]} />
            <Text variant="bodySm" weight="semibold">{daily.luckyColor.name}</Text>
          </View>
          <Text variant="caption" tone="muted" style={{ marginTop: 4 }}>{daily.luckyColor.reason}</Text>
        </View>
      </Card>
      )}
      {daily.numerology && (
      <Card style={{ marginBottom: spacing.sm }}>
        <Text variant="label" tone="muted" style={{ marginBottom: spacing.xs }}>{t('ui.DailyHoroscopeScreen.luckyNumber', 'LUCKY NUMBER').toUpperCase()}</Text>
        <Text variant="title" weight="semibold">{daily.numerology.luckyNumber}</Text>
        <Text variant="caption" tone="muted" style={{ marginTop: 4 }}>
          {t('ui.DailyHoroscopeScreen.luckyNumberExplanation', 'Calculated from your personal-day numerology (birth date + today\'s date) blended with today\'s real transiting Moon nakshatra.')}
        </Text>
      </Card>
      )}

      <Section title={t('ui.DailyHoroscopeScreen.aSmallDailyChallenge')}><Text variant="bodySm" tone="secondary">{daily.dailyChallenge}</Text></Section>
      <Section title={t('ui.DailyHoroscopeScreen.reflectionQuestion')}><Text variant="bodySm" tone="accent">{daily.reflectionQuestion}</Text></Section>

      <Card style={{ marginBottom: spacing.sm }} onPress={() => setExplanationOpen((o) => !o)}>
        <View style={styles.sectionHeader}>
          <Text variant="bodySm" weight="semibold">{t('ui.DailyHoroscopeScreen.astrologyBehindThisReading')}</Text>
          {explanationOpen ? <ChevronUp size={16} color={color.textMuted} /> : <ChevronDown size={16} color={color.textMuted} />}
        </View>
        {explanationOpen && (
          <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>{daily.astrologicalExplanation}</Text>
        )}
      </Card>

      <View style={{ marginTop: spacing.lg }}>
        <Text variant="subtitle" weight="semibold" style={{ marginBottom: spacing.sm }}>{t('ui.DailyHoroscopeScreen.askAFollowUpQuestion')}</Text>
        {answers.map((a, i) => (
          <Card key={i} style={{ marginBottom: spacing.sm }}><Text variant="bodySm" tone="secondary">{a}</Text></Card>
        ))}
        <TextInput
          value={question}
          onChangeText={setQuestion}
          placeholder={t('ui.DailyHoroscopeScreen.askAboutTodaySReading')} accessibilityLabel={t('ui.DailyHoroscopeScreen.askAboutTodaySReading')}
          placeholderTextColor={color.textMuted}
          style={styles.input}
        />
        <Button label={t('ui.DailyHoroscopeScreen.ask')} loading={asking} style={{ marginTop: spacing.sm }} onPress={handleAsk} />
      </View>
    </PageContainer>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card style={{ marginBottom: spacing.sm }}>
      <Text variant="label" tone="muted" style={{ marginBottom: spacing.xs }}>{title.toUpperCase()}</Text>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  transitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayChip: {
    width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: color.border, backgroundColor: color.surface,
  },
  dayChipSelected: {
    backgroundColor: color.primary, borderColor: color.primary,
  },
  colorSwatchLarge: {
    width: 24, height: 24, borderRadius: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    color: color.textPrimary,
  },
});
