import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import {
  Briefcase, BriefcaseBusiness, ChevronRight, CircleUser, Compass, Crown, Download, Footprints,
  Gem, GraduationCap, Heart, HeartHandshake, Landmark, Lock, ScrollText, Search, TrendingUp,
  Users, Wallet, type LucideIcon,
} from 'lucide-react-native';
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

type ReportTile = { key: string; icon: LucideIcon; live?: boolean };
type ReportGroup = { key: string; tiles: ReportTile[] };

// Only Marriage Compatibility is actually built (Guna/Bhava/Graha Milan +
// doshas, see src/screens/match/). Every other tile here is a preview of
// what's planned - shown locked with "coming soon" rather than hidden, so
// the catalogue reads as a roadmap, not a dead end.
const GROUPS: ReportGroup[] = [
  {
    key: 'loveMarriage',
    tiles: [
      { key: 'loveStyle', icon: Heart },
      { key: 'marriage', icon: HeartHandshake, live: true },
      { key: 'idealPartner', icon: CircleUser },
      { key: 'spouse', icon: Users },
      { key: 'inLaws', icon: Users },
    ],
  },
  {
    key: 'money',
    tiles: [
      { key: 'billionairePotential', icon: Gem },
      { key: 'wealth', icon: Wallet },
    ],
  },
  {
    key: 'work',
    tiles: [
      { key: 'career', icon: Briefcase },
      { key: 'business', icon: TrendingUp },
      { key: 'jobOrBusiness', icon: BriefcaseBusiness },
      { key: 'govtJob', icon: Landmark },
      { key: 'firstJob', icon: Footprints },
      { key: 'jobSearch', icon: Search },
    ],
  },
  {
    key: 'selfGrowth',
    tiles: [
      { key: 'intelligence', icon: GraduationCap },
      { key: 'lifeGuidance', icon: Compass },
      { key: 'personality', icon: CircleUser },
    ],
  },
];

function rupees(cents: number): string {
  return `₹${Math.round(cents / 100).toLocaleString('en-IN')}`;
}

/**
 * The Reports tab: a catalogue of Palm Setu's report types. Today only
 * Marriage Compatibility (Kundli matching) is live; the rest are shown
 * locked as a roadmap so the catalogue's real shape is visible even before
 * each report type ships. Reports are bought as credits; creating one
 * spends a credit, and every finished report can be reopened or downloaded
 * as a PDF any time (right after it's generated, and later from history).
 */
export function ReportsHubScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const canBuy = usePaidExtrasVisible();
  const [credits, setCredits] = useState<MatchWalletBalance | null>(null);
  const [packs, setPacks] = useState<MatchPackage[]>([]);
  const [reports, setReports] = useState<MatchReportSummary[] | null>(null);
  const [buyPack, setBuyPack] = useState<string | null | undefined>(undefined);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comingSoon, setComingSoon] = useState<string | null>(null);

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

  const pressTile = (tile: ReportTile) => {
    if (tile.live) { navigation.navigate('Match'); return; }
    setComingSoon(tile.key);
  };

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

      {GROUPS.map((group, gi) => (
        <FadeInUp key={group.key} delay={80 + gi * 60}>
          <View style={{ marginTop: gi === 0 ? 0 : spacing.lg }}>
            <SectionHeader title={t(`reports.group.${group.key}`)} />
            <View style={styles.grid}>
              {group.tiles.map((tile) => (
                <Pressable
                  key={tile.key}
                  onPress={() => pressTile(tile)}
                  accessibilityRole="button"
                  accessibilityLabel={t(`reports.tile.${tile.key}`)}
                  style={styles.tileWrap}
                >
                  <Card tint={tile.live ? featureTint.soulmate : undefined} style={styles.tile}>
                    <IconBadge icon={tile.icon} tint={tile.live ? featureTint.soulmate : undefined} size={44} round />
                    {!tile.live && (
                      <View style={styles.lockBadge}><Lock size={10} color={color.textPrimary} /></View>
                    )}
                  </Card>
                  <Text variant="caption" weight="semibold" style={styles.tileLabel} numberOfLines={2}>
                    {t(`reports.tile.${tile.key}`)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </FadeInUp>
      ))}

      {comingSoon && (
        <FadeInUp>
          <Card style={{ marginTop: spacing.lg, alignItems: 'center', paddingVertical: spacing.md }}>
            <Text variant="bodySm" tone="secondary" style={{ textAlign: 'center' }}>
              {t('reports.comingSoonNotice', { name: t(`reports.tile.${comingSoon}`) })}
            </Text>
          </Card>
        </FadeInUp>
      )}

      <FadeInUp delay={340}>
        <Card elevated style={{ marginTop: spacing.xl }}>
          <View style={styles.creditRow}>
            <Heart size={14} color={featureTint.soulmate.solid} />
            <Text variant="bodySm" weight="semibold" style={{ marginLeft: 6, flex: 1 }}>{t('reports.available', { count: left })}</Text>
            {canBuy && <Button label={t('reports.buy')} onPress={() => setBuyPack(null)} />}
          </View>
        </Card>
      </FadeInUp>

      {canBuy && (
        <FadeInUp delay={460}>
          <View style={{ marginTop: spacing.xl }}>
            <SectionHeader title={t('reports.pricingTitle')} />
            {packs.map((p) => (
              <Pressable key={p.id} onPress={() => setBuyPack(p.id)} accessibilityRole="button">
                <Card elevated tint={p.isBestValue ? featureTint.guidance : undefined} style={[styles.packRow, p.isBestValue && styles.packBest]}>
                  {p.isBestValue && (
                    <View style={styles.bestBadge}><Text variant="caption" weight="semibold" style={{ color: color.bg }}>{t('matching.buySheet.bestValue')}</Text></View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text variant="bodySm" tone="muted">{p.label}</Text>
                    <Text variant="subtitle" weight="semibold" style={{ marginTop: 2 }}>
                      {t('reports.reportsCount', { count: p.credits })}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    {!!p.discountPercent && (
                      <View style={styles.discountRow}>
                        <View style={styles.discountBadge}><Text variant="caption" weight="semibold" style={{ color: color.bg }}>{t('reports.percentOff', { percent: p.discountPercent })}</Text></View>
                        {p.originalPriceCents != null && (
                          <Text variant="caption" tone="muted" style={styles.strikePrice}>{rupees(p.originalPriceCents)}</Text>
                        )}
                      </View>
                    )}
                    <Text variant="title" weight="semibold" style={{ color: p.isBestValue ? color.gold : color.textPrimary }}>{rupees(p.priceCents)}</Text>
                    <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>{t('reports.promoCode')}</Text>
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        </FadeInUp>
      )}

      <FadeInUp delay={520}>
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
        visible={buyPack !== undefined}
        initialPackageId={buyPack ?? null}
        onClose={() => setBuyPack(undefined)}
        onPurchased={(balance) => { setCredits(balance); setBuyPack(undefined); }}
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
  creditRow: { flexDirection: 'row', alignItems: 'center' },
  incRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: spacing.sm, marginHorizontal: -spacing.xs },
  tileWrap: { width: '25%', paddingHorizontal: spacing.xs, marginBottom: spacing.md, alignItems: 'center' },
  tile: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  lockBadge: {
    position: 'absolute', bottom: 6, right: 6, width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceElevated, borderWidth: 1, borderColor: color.border,
  },
  tileLabel: { marginTop: spacing.xs, textAlign: 'center' },
  packRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  packBest: { borderColor: 'rgba(232,184,92,0.6)' },
  bestBadge: { position: 'absolute', top: -10, left: spacing.md, backgroundColor: color.gold, borderRadius: radius.pill, paddingVertical: 2, paddingHorizontal: 10 },
  discountRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  discountBadge: { backgroundColor: color.success, borderRadius: radius.pill, paddingVertical: 1, paddingHorizontal: 6 },
  strikePrice: { textDecorationLine: 'line-through' },
  reportRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  pdfChip: {
    width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: color.accentBorder, backgroundColor: color.accentMuted,
  },
});
