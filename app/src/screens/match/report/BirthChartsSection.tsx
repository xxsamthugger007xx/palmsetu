import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Card } from '../../../components/Card';
import { Text } from '../../../components/Text';
import { KundliChartSvg } from '../../../components/kundli/KundliChartSvg';
import { color, radius, spacing } from '../../../theme/tokens';
import { ChartLoadState } from './useProfileChart';

function ChartPane({ state }: { state: ChartLoadState }) {
  const { t } = useTranslation();
  if (state.status === 'loading') {
    return <View style={styles.paneCenter}><ActivityIndicator color={color.accent} /></View>;
  }
  if (state.status === 'unavailable') {
    return (
      <View style={styles.paneCenter}>
        <Text variant="bodySm" tone="muted" style={{ textAlign: 'center' }}>{state.reason}</Text>
      </View>
    );
  }
  return (
    <View style={{ alignItems: 'center' }}>
      <KundliChartSvg style="northIndia" data={state.data} size={260} />
      <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
        {t('matching.report.ascendantLabel', { sign: state.data.ascendantSign })}
      </Text>
    </View>
  );
}

/** Tabbed North-Indian-style diamond charts for both profiles - reuses
 * KundliChartSvg (the existing single-person Kundli feature's chart
 * renderer, src/components/kundli/KundliChartSvg.tsx) unmodified; only the
 * data source (useProfileChart.ts) is new. */
export function BirthChartsSection({
  profileAName, profileBName, selfState, otherState, onLayout,
}: {
  profileAName: string;
  profileBName: string;
  selfState: ChartLoadState;
  otherState: ChartLoadState;
  onLayout?: (y: number) => void;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'A' | 'B'>('A');

  return (
    <View onLayout={onLayout ? (e) => onLayout(e.nativeEvent.layout.y) : undefined} style={{ marginTop: spacing.xl }}>
      <Text variant="title" weight="semibold">{t('matching.report.birthChartsTitle')}</Text>

      <View style={styles.tabRow}>
        <Pressable onPress={() => setTab('A')} style={[styles.tab, tab === 'A' && styles.tabActive]}>
          <Text variant="bodySm" weight="semibold" tone={tab === 'A' ? 'accent' : 'secondary'} numberOfLines={1}>
            {t('matching.report.kundliTabFor', { name: profileAName })}
          </Text>
        </Pressable>
        <Pressable onPress={() => setTab('B')} style={[styles.tab, tab === 'B' && styles.tabActive]}>
          <Text variant="bodySm" weight="semibold" tone={tab === 'B' ? 'accent' : 'secondary'} numberOfLines={1}>
            {t('matching.report.kundliTabFor', { name: profileBName })}
          </Text>
        </Pressable>
      </View>

      <Card elevated style={{ marginTop: spacing.md, minHeight: 300 }}>
        <ChartPane state={tab === 'A' ? selfState : otherState} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  tabRow: { flexDirection: 'row', marginTop: spacing.md, gap: spacing.sm },
  tab: {
    flex: 1, paddingVertical: spacing.sm, borderRadius: radius.md,
    borderWidth: 1, borderColor: color.border, backgroundColor: color.surface, alignItems: 'center',
  },
  tabActive: { borderColor: color.accentBorder, backgroundColor: color.accentMuted },
  paneCenter: { minHeight: 260, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg },
});
