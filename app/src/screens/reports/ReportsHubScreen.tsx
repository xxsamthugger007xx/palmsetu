import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, Crown, Download, FileHeart, Heart, ScrollText } from 'lucide-react-native';
import { PageContainer } from '../../components/PageContainer';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { IconBadge } from '../../components/IconBadge';
import { FadeInUp } from '../../components/FadeInUp';
import { SectionHeader } from '../../components/SectionHeader';
import { color, featureTint, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { matchingApi, MatchPackage, MatchReportSummary, MatchWalletBalance } from '../../services/matchingApi';
import { BuyMatchesSheet } from '../match/BuyMatchesSheet';
import { usePaidExtrasVisible } from '../../hooks/usePaidExtras';
import { exportReportPdf } from '../../utils/exportReportPdf';
import { asApiError } from '../../services/apiRequest';
import { appLocale } from '../../utils/locale';

const BANNER = require('../../../assets/explore/lovetest.webp');
const INCLUDED = ['inc1', 'inc2', 'inc3', 'inc4', 'inc5', 'inc6'] as const;

function rupees(cents: number): string {
  return `₹${Math.round(cents / 100).toLocaleString('en-IN')}`;
}

/**
 * The Reports tab: the home of Palm Setu's paid, downloadable reports. Today
 * that is the Marriage Compatibility Report (Kundli matching). Reports are
 * bought as credits (1 for ₹299, 3 for ₹399); creating one spends a credit,
 * and every finished report can be reopened or downloaded as a PDF any time.
 */
export function ReportsHubScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const canBuy = usePaidExtrasVisible();
  const [credits, setCredits] = useState<MatchWalletBalance | null>(null);
  const [packs, setPacks] = useState<MatchPackage[]>([]);
  const [reports, setReports] = useState<MatchReportSummary[] | null>(null);
  const [buyPack, setBuyPack] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [c, p, r] = await Promise.allSettled([matchingApi.getCredits(), matchingApi.getPackages(), matchingApi.getReports()]);
    if (c.status === 'fulfilled') setCredits(c.value);
    if (p.status === 'fulfilled') setPacks(p.value.items);
    setReports(r.status === 'fulfilled' ? r.value.items.filter((x) => x.reportStatus === 'completed') : []);
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const download = (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setError(null);
    exportReportPdf(id)
      .catch((e) => setError(asApiError(e).message || t('matching.report.pdfFailed')))
      .finally(() => setBusyId(null));
  };

  const left = credits?.availableCredits ?? 0;
  const baseline = packs.find((p) => p.credits === 1);

  return (
    <PageContainer stars onRefresh={load}>
      <FadeInUp>
        <View style={styles.titleRow}>
          <Text variant="display" weight="semibold">{t('reports.title')}</Text>
          <View style={styles.premiumPill}>
            <Crown size={12} color={color.gold} />
            <Text variant="caption" weight="semibold" style={{ color: color.gold, marginLeft: 4 }}>{t('reports.premium')}</Text>
          </View>
        </View>
        <Text variant="bodySm" tone="secondary" style={{ marginTop: 4, marginBottom: spacing.lg }}>{t('reports.subtitle')}</Text>
      </FadeInUp>

      <FadeInUp delay={80}>
        <Card elevated tint={featureTint.soulmate} padded={false} style={{ overflow: 'hidden' }}>
          <View>
            <Image source={BANNER} style={styles.banner} resizeMode="cover" accessibilityIgnoresInvertColors />
            <LinearGradient colors={['rgba(8,12,24,0)', 'rgba(8,12,24,0.92)']} style={StyleSheet.absoluteFill} />
            <View style={styles.bannerText}>
              <IconBadge icon={FileHeart} tint={featureTint.soulmate} size={40} />
              <Text variant="subtitle" weight="semibold" style={{ marginLeft: spacing.sm, flex: 1 }}>{t('reports.heroTitle')}</Text>
            </View>
          </View>
          <View style={{ padding: spacing.md }}>
            <Text variant="bodySm" tone="secondary">{t('reports.heroDesc')}</Text>
            <View style={styles.creditRow}>
              <Heart size={14} color={featureTint.soulmate.solid} />
              <Text variant="bodySm" weight="semibold" style={{ marginLeft: 6 }}>{t('reports.available', { count: left })}</Text>
            </View>
            <Button label={t('reports.create')} icon={ScrollText} fullWidth style={{ marginTop: spacing.md }} onPress={() => navigation.navigate('Match')} />
          </View>
        </Card>
      </FadeInUp>

      <FadeInUp delay={150}>
        <Card style={{ marginTop: spacing.md }}>
          <Text variant="label" tone="muted">{t('reports.included')}</Text>
          {INCLUDED.map((k) => (
            <View key={k} style={styles.incRow}>
              <View style={styles.tick}><Check size={11} color={color.onPrimary} strokeWidth={3} /></View>
              <Text variant="bodySm" style={{ flex: 1, marginLeft: spacing.sm }}>{t(`reports.${k}`)}</Text>
            </View>
          ))}
        </Card>
      </FadeInUp>

      <FadeInUp delay={220}>
        <View style={{ marginTop: spacing.xl }}>
          <SectionHeader title={t('reports.pricingTitle')} />
          {canBuy ? (
            <View style={styles.packRow}>
              {packs.map((p) => (
                <Pressable key={p.id} onPress={() => setBuyPack(p.id)} accessibilityRole="button" style={{ flex: 1 }}>
                  <Card elevated tint={p.isBestValue ? featureTint.guidance : undefined} style={[styles.pack, p.isBestValue && styles.packBest]}>
                    {p.isBestValue && (
                      <View style={styles.bestBadge}><Text variant="caption" weight="semibold" style={{ color: color.bg }}>{t('matching.buySheet.bestValue')}</Text></View>
                    )}
                    <Text variant="bodySm" weight="semibold">{p.label}</Text>
                    <Text variant="title" weight="semibold" style={{ marginTop: 4, color: p.isBestValue ? color.gold : color.textPrimary }}>{rupees(p.priceCents)}</Text>
                    {p.credits > 1 && (
                      <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
                        {t('reports.perReport', { price: rupees(Math.round(p.priceCents / p.credits)) })}
                      </Text>
                    )}
                    {p.credits > 1 && baseline && baseline.priceCents * p.credits > p.priceCents && (
                      <Text variant="caption" style={{ color: color.success, marginTop: 2 }}>
                        {t('reports.save', { amount: rupees(baseline.priceCents * p.credits - p.priceCents) })}
                      </Text>
                    )}
                    <View style={styles.buyChip}><Text variant="caption" weight="semibold" tone="accent">{t('reports.buy')}</Text></View>
                  </Card>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text variant="bodySm" tone="muted">{t('reports.buyUnavailable')}</Text>
          )}
        </View>
      </FadeInUp>

      <FadeInUp delay={290}>
        <View style={{ marginTop: spacing.xl }}>
          <SectionHeader
            title={t('reports.yourReports')}
            action={reports && reports.length > 3 ? t('reports.viewAll') : undefined}
            onActionPress={() => navigation.navigate('MatchPastMatches')}
          />
          {error && <Text variant="caption" tone="danger" style={{ marginBottom: spacing.sm }}>{error}</Text>}
          {reports === null && <ActivityIndicator color={color.accent} style={{ marginTop: spacing.md }} />}
          {reports?.length === 0 && (
            <Card style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
              <IconBadge icon={ScrollText} tint={featureTint.guidance} size={44} round />
              <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>{t('reports.empty')}</Text>
            </Card>
          )}
          {reports?.slice(0, 3).map((r) => (
            <Card key={r.id} style={styles.reportRow} onPress={() => navigation.navigate('MatchReportDetail', { reportId: r.id })}>
              <IconBadge icon={Heart} tint={featureTint.soulmate} size={40} />
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text variant="bodySm" weight="semibold" numberOfLines={1}>{t('reports.forName', { name: r.profileBName || t('matching.report.profileBFallbackName') })}</Text>
                <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
                  {new Date(r.createdAt).toLocaleDateString(appLocale(), { year: 'numeric', month: 'short', day: 'numeric' })}
                  {r.gunaScore != null ? `  ·  ${t('matching.pastMatches.gunaScore', { score: r.gunaScore })}` : ''}
                </Text>
              </View>
              <Pressable onPress={() => download(r.id)} hitSlop={8} style={styles.pdfChip} accessibilityRole="button" accessibilityLabel={t('matching.report.downloadPdf')}>
                {busyId === r.id ? <ActivityIndicator size="small" color={color.accent} /> : <Download size={15} color={color.accent} />}
              </Pressable>
              <ChevronRight size={16} color={color.textMuted} style={{ marginLeft: spacing.xs }} />
            </Card>
          ))}
        </View>
      </FadeInUp>

      <BuyMatchesSheet
        visible={buyPack !== null}
        initialPackageId={buyPack}
        onClose={() => setBuyPack(null)}
        onPurchased={(balance) => { setCredits(balance); setBuyPack(null); }}
      />
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  premiumPill: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, marginLeft: spacing.sm, marginTop: 6,
    borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(232,184,92,0.5)', backgroundColor: 'rgba(232,184,92,0.12)',
  },
  banner: { width: '100%', height: 130 },
  bannerText: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.sm, flexDirection: 'row', alignItems: 'center' },
  creditRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  incRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  tick: { width: 18, height: 18, borderRadius: 9, backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center' },
  packRow: { flexDirection: 'row', gap: spacing.md },
  pack: { alignItems: 'center', justifyContent: 'center', paddingTop: spacing.lg, flex: 1 },
  packBest: { borderColor: 'rgba(232,184,92,0.6)' },
  bestBadge: { position: 'absolute', top: -10, backgroundColor: color.gold, borderRadius: radius.pill, paddingVertical: 2, paddingHorizontal: 10 },
  buyChip: {
    marginTop: spacing.sm, paddingHorizontal: 16, paddingVertical: 5, borderRadius: radius.pill,
    borderWidth: 1, borderColor: color.accentBorder, backgroundColor: color.accentMuted,
  },
  reportRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  pdfChip: {
    width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: color.accentBorder, backgroundColor: color.accentMuted,
  },
});
