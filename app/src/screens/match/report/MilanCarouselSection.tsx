import React, { useRef, useState } from 'react';
import { Dimensions, LayoutAnimation, NativeScrollEvent, NativeSyntheticEvent, Platform, Pressable, ScrollView, StyleSheet, UIManager, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Card } from '../../../components/Card';
import { Text } from '../../../components/Text';
import { StatusBadge } from '../../../components/StatusBadge';
import { ArcGauge } from '../../../components/ArcGauge';
import { FadeDivider } from '../../../components/FadeDivider';
import { color, radius, spacing } from '../../../theme/tokens';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

/** One normalized card for the carousel - the screen flattens Guna Milan's
 * always-available KootaResult[] and Bhava/Graha Milan's
 * MaybeAvailable-per-category shape into this single shape so this
 * component never needs to know which section it's rendering. */
export interface MilanCardItem {
  key: string;
  name: string;
  maxPoints: number;
  /** null = this category is unavailable (missing birth time/location) -
   * rendered as a distinct state, never a fabricated 0. */
  obtainedPoints: number | null;
  unavailableReason?: string;
  /** Server-written prose explaining this item's real score. Null when the
   * AI interpretation pass failed for the whole report (see `aiAvailable`
   * on the parent section) or - for an unavailable category - there is
   * nothing numeric to explain. */
  explanation: string | null;
}

const SCREEN_WIDTH = Dimensions.get('window').width;
const CARD_WIDTH = Math.min(SCREEN_WIDTH - spacing.lg * 2 - 28, 340);
const CARD_GAP = spacing.sm;
const LAYOUT_ANIMATION_CONFIG = { duration: 180, update: { type: LayoutAnimation.Types.easeInEaseOut } };

function MilanCard({ item, aiAvailable }: { item: MilanCardItem; aiAvailable: boolean }) {
  const { t } = useTranslation();
  const isUnavailable = item.obtainedPoints === null;
  return (
    <Card elevated style={{ width: CARD_WIDTH }}>
      <View style={styles.cardHeader}>
        <Text variant="subtitle" weight="semibold" style={{ flex: 1, marginRight: spacing.sm }}>{item.name}</Text>
        {isUnavailable ? (
          <StatusBadge label={t('matching.report.unavailable')} status="neutral" />
        ) : (
          <StatusBadge
            label={`${item.obtainedPoints}/${item.maxPoints}`}
            status={item.obtainedPoints! / item.maxPoints >= 0.5 ? 'success' : 'danger'}
          />
        )}
      </View>
      <FadeDivider />
      {isUnavailable ? (
        <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.sm }}>
          {item.unavailableReason ?? t('matching.report.categoryUnavailableGeneric')}
        </Text>
      ) : !aiAvailable ? (
        <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.sm }}>
          {t('matching.report.explanationUnavailable')}
        </Text>
      ) : (
        <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.sm }}>
          {item.explanation ?? t('matching.report.explanationUnavailable')}
        </Text>
      )}
    </Card>
  );
}

type Props = {
  title: string;
  description: string;
  totalObtained: number;
  totalMax: number;
  /** Bhava/Graha Milan only - how much of totalMax couldn't be scored at
   * all (missing birth time), shown as a caveat under the gauge. */
  unavailableMax?: number;
  items: MilanCardItem[];
  aiAvailable: boolean;
  onLayout?: (y: number) => void;
};

/** Description + large ArcGauge + a horizontally swipeable, dot-indicated
 * carousel of per-item cards - the shared layout for the Guna/Bhava/Graha
 * Milan sections, built on the same ScrollView+snap+dots technique as
 * home/TodaysTimingsCard.tsx rather than introducing a new carousel
 * pattern. */
export function MilanCarouselSection({ title, description, totalObtained, totalMax, unavailableMax, items, aiAvailable, onLayout }: Props) {
  const { t } = useTranslation();
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const updateActiveIndexFromOffset = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / (CARD_WIDTH + CARD_GAP));
    const clamped = Math.max(0, Math.min(items.length - 1, index));
    setActiveIndex((prev) => {
      if (prev === clamped) return prev;
      LayoutAnimation.configureNext(LAYOUT_ANIMATION_CONFIG);
      return clamped;
    });
  };

  return (
    <View onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.y) : undefined} style={{ marginTop: spacing.xl }}>
      <Text variant="title" weight="semibold">{title}</Text>
      <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.xs }}>{description}</Text>

      <View style={{ marginTop: spacing.lg, alignItems: 'center' }}>
        <ArcGauge size={160} value={totalObtained} max={totalMax} />
        {!!unavailableMax && unavailableMax > 0 && (
          <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
            {t('matching.report.unavailableMaxNote', { count: unavailableMax })}
          </Text>
        )}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CARD_WIDTH + CARD_GAP}
        snapToAlignment="start"
        contentContainerStyle={{ gap: CARD_GAP, paddingTop: spacing.lg, paddingRight: spacing.lg }}
        onScrollEndDrag={updateActiveIndexFromOffset}
        onMomentumScrollEnd={updateActiveIndexFromOffset}
      >
        {items.map((item) => <MilanCard key={item.key} item={item} aiAvailable={aiAvailable} />)}
      </ScrollView>

      {items.length > 1 && (
        <View style={styles.dotsRow}>
          {items.map((item, i) => (
            <Pressable
              key={item.key}
              onPress={() => { scrollRef.current?.scrollTo({ x: i * (CARD_WIDTH + CARD_GAP), animated: true }); setActiveIndex(i); }}
              style={[styles.dot, i === activeIndex && styles.dotActive]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  dotsRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: spacing.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.border },
  dotActive: { width: 16, backgroundColor: color.accent, borderRadius: radius.sm },
});
