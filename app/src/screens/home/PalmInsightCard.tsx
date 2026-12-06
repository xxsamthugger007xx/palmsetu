import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronRight, ScanLine } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/Card';
import { IconBadge } from '../../components/IconBadge';
import { Text } from '../../components/Text';
import { color, featureTint, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { PalmReading } from '../../types/palm';

/** Home card with the latest palm reading summary. `undefined` = still loading, `null` = no reading yet. */
export function PalmInsightCard({ latestPalmReading }: { latestPalmReading: PalmReading | null | undefined }) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
  <Card
          elevated
          tint={featureTint.palm}
          style={{ marginBottom: spacing.sm, borderColor: featureTint.palm.soft }}
          onPress={() => navigation.navigate(latestPalmReading ? 'PalmHistory' : 'PalmIntro')}
        >
          <View style={styles.cardHeaderRow}>
            <View style={styles.titleRow}>
              <IconBadge icon={ScanLine} tint={featureTint.palm} size={32} round />
              <Text variant="label" tone="accent" style={{ marginLeft: spacing.sm }}>{t('home.palmInsightTitle')}</Text>
            </View>
            <ChevronRight size={16} color={color.textMuted} />
          </View>
          {latestPalmReading === undefined ? (
            <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.md }}>{t('common.loading')}</Text>
          ) : latestPalmReading ? (
            <>
              <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.md }}>
                {latestPalmReading.freeReading.summary}
                {latestPalmReading.freeReading.summaryTruncated ? '…' : ''}
              </Text>
              <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>
                {t('home.palmInsightScanned', {
                  date: new Date(latestPalmReading.createdAt).toLocaleDateString(),
                  count: latestPalmReading.freeReading.sections.length,
                })}
              </Text>
            </>
          ) : (
            <>
              <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.md }}>{t('home.palmInsightEmpty')}</Text>
              <View style={styles.cta}>
                <Text variant="caption" weight="semibold" style={{ color: featureTint.palm.solid }}>{t('palm.scanMyPalm')}</Text>
                <ChevronRight size={14} color={featureTint.palm.solid} />
              </View>
            </>
          )}
        </Card>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  iconBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: featureTint.palm.soft, alignItems: 'center', justifyContent: 'center' },
  cta: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginTop: spacing.md,
    paddingVertical: 6, paddingLeft: 12, paddingRight: 8, borderRadius: radius.pill, backgroundColor: featureTint.palm.soft,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
