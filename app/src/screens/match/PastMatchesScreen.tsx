import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/PageContainer';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { IconButton } from '../../components/Button';
import { color, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { matchingApi, MatchReportSummary } from '../../services/matchingApi';
import { appLocale } from '../../utils/locale';

function statusTone(status: MatchReportSummary['reportStatus']): 'success' | 'warning' | 'danger' {
  if (status === 'completed') return 'success';
  if (status === 'failed') return 'danger';
  return 'warning';
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(appLocale(), { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Simple past-matches list - name/score/date/status per spec. "name" here
 * is the match type label (the list endpoint, GET /matching/reports, does
 * not return the second profile's name, only its id - the full name lives
 * on the MatchProfile, which the Phase-4 report detail screen will join
 * against; showing it here would mean an extra N+1 fetch per row for a
 * Phase-3 list screen, so it's left to that detail screen instead). */
export function PastMatchesScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [items, setItems] = useState<MatchReportSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    matchingApi.getReports()
      .then((res) => { setItems(res.items); setError(null); })
      .catch(() => setError(t('matching.pastMatches.couldNotLoad')));
  }, [t]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <PageContainer onRefresh={async () => load()}>
      <View style={styles.header}>
        <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />
      </View>
      <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm }}>{t('matching.pastMatches.title')}</Text>

      {items === null && !error && <ActivityIndicator color={color.accent} style={{ marginTop: spacing.xl }} />}
      {error && <Text variant="bodySm" tone="danger" style={{ marginTop: spacing.xl, textAlign: 'center' }}>{error}</Text>}
      {items?.length === 0 && (
        <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.xl, textAlign: 'center' }}>
          {t('matching.pastMatches.empty')}
        </Text>
      )}

      {items?.map((report) => (
        <Card
          key={report.id}
          style={styles.row}
          // Phase-4 stub: the real report detail screen does not exist yet
          // (see MatchReportDetailScreen.tsx), this only proves the
          // navigation wiring works end to end.
          onPress={() => navigation.navigate('MatchReportDetail', { reportId: report.id })}
        >
          <View style={{ flex: 1 }}>
            <Text variant="bodySm" weight="semibold">{report.matchType === 'marriage_kundali' ? t('matching.matchType.marriageKundali') : report.matchType}</Text>
            <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>{formatDate(report.createdAt)}</Text>
          </View>
          {report.gunaScore != null && (
            <Text variant="bodySm" weight="semibold" tone="accent" style={{ marginRight: spacing.sm }}>
              {t('matching.pastMatches.gunaScore', { score: report.gunaScore })}
            </Text>
          )}
          <Text variant="caption" weight="semibold" tone={statusTone(report.reportStatus)} style={{ marginRight: spacing.sm }}>
            {t(`matching.pastMatches.status_${report.reportStatus}`)}
          </Text>
          <ChevronRight size={16} color={color.textMuted} />
        </Card>
      ))}
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
});
