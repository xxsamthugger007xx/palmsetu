import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, LayoutChangeEvent, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronDown, Download, Share2, X, Info, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { PageContainer } from '../../components/PageContainer';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { Button, IconButton } from '../../components/Button';
import { StatusBadge } from '../../components/StatusBadge';
import { FadeDivider } from '../../components/FadeDivider';
import { ArcGauge } from '../../components/ArcGauge';
import { AIAvatar } from '../../components/AIAvatar';
import { EmptyState } from '../../components/EmptyState';
import { ListSkeleton } from '../../components/ListSkeleton';

import { color, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { asApiError } from '../../services/apiRequest';
import {
  matchingApi, CompatibilityReport, MatchProfile, MatchCalculationResult, DoshaResult,
} from '../../services/matchingApi';
import { astrologyApi } from '../../services/astrologyApi';
import { BirthProfile, NatalSummary } from '../../types/astrology';
import { appLocale } from '../../utils/locale';
import { exportReportPdf } from '../../utils/exportReportPdf';
import { shareText } from '../../utils/shareContent';
import { useUserProfile } from '../../context/UserProfileContext';

import { MilanCarouselSection, MilanCardItem } from './report/MilanCarouselSection';
import { BirthChartsSection } from './report/BirthChartsSection';
import { useSelfChart, useOtherChart } from './report/useProfileChart';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type RouteT = RouteProp<RootStackParamList, 'MatchReportDetail'>;
type TFn = (key: string, opts?: Record<string, unknown>) => string;

function toAvatarGender(g: MatchProfile['gender']): 'man' | 'woman' | 'non-binary' | 'prefer-not-to-say' {
  return g === 'unspecified' ? 'prefer-not-to-say' : g;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(appLocale(), { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatBirthDate(dateOnly: string): string {
  return new Date(`${dateOnly}T00:00:00`).toLocaleDateString(appLocale(), { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatBirthTime(time: string | null): string | null {
  if (!time) return null;
  const [h, m] = time.split(':');
  const d = new Date();
  d.setHours(Number(h), Number(m), 0, 0);
  return d.toLocaleTimeString(appLocale(), { hour: 'numeric', minute: '2-digit' });
}

// The server only ever sends a colour NAME
// (MatchAiInterpretations.muchMoreToKnow.compatibleColours is string[], no
// hex - unlike DailyHoroscope.luckyColor, which the backend computes a hex
// for). This is a small client-side swatch approximation for common names
// only; an unrecognized name still shows as real text, just without a
// matching tint, rather than a fabricated color.
const COLOR_NAME_HEX: Record<string, string> = {
  red: '#D9706A', maroon: '#7A2E2E', pink: '#F08DB5', rose: '#E7A98C',
  orange: '#E29B4C', gold: '#E8B85C', yellow: '#E8D96A', cream: '#F3E9D2',
  green: '#6FBE8F', emerald: '#2E8B57', teal: '#5EC8E5', turquoise: '#40C4B4',
  blue: '#6C9BD9', navy: '#2B3A67', purple: '#A78BFA', violet: '#9184D9',
  lavender: '#D2CEFD', white: '#F3F5FE', ivory: '#F6F1E3', silver: '#C9CDDE',
  grey: '#9397AB', gray: '#9397AB', black: '#292B31', brown: '#8B5E3C',
};
function colorForName(name: string): string {
  return COLOR_NAME_HEX[name.trim().toLowerCase()] ?? color.surfaceElevated;
}

/** Derives a real recommendation line from the actual Guna Milan total
 * against the traditional 18/36 (50%) minimum-acceptable threshold, with
 * further real bands above it - never a single static sentence regardless
 * of score. A high-severity dosha (Nadi/Mrityu Shadashtak) adds a short
 * caution clause on top, also driven by the real computed `presence`. */
function gunaMilanRecommendation(calc: MatchCalculationResult, t: TFn): string {
  const { totalObtained, totalMax } = calc.gunaMilan;
  const ratio = totalObtained / totalMax;
  const threshold = Math.round(totalMax / 2);
  let base: string;
  if (ratio < 0.5) base = t('matching.report.recBelowThreshold', { obtained: totalObtained, max: totalMax, threshold });
  else if (ratio < 25 / 36) base = t('matching.report.recAverage', { obtained: totalObtained, max: totalMax, threshold });
  else if (ratio < 33 / 36) base = t('matching.report.recGood', { obtained: totalObtained, max: totalMax });
  else base = t('matching.report.recExcellent', { obtained: totalObtained, max: totalMax });

  const highDosha = calc.doshas.find((d) => d.presence && d.severity === 'high');
  if (highDosha) base += ` ${t('matching.report.recDoshaCaution', { doshaName: highDosha.name })}`;
  return base;
}

function doshaStatus(d: DoshaResult): 'success' | 'warning' | 'danger' {
  if (!d.presence) return 'success';
  return d.severity === 'high' ? 'danger' : 'warning';
}

const SECTION_IDS = [
  'certificate', 'userDetails', 'birthCharts', 'gunaMilan', 'bhavaMilan',
  'grahaMilan', 'muchMore', 'doshas', 'remedies', 'founder',
] as const;
type SectionId = (typeof SECTION_IDS)[number];

/** Palm Setu Marriage Compatibility full report - reads the real
 * GET /matching/reports/:id response (server/src/routes/matching.ts) plus
 * the signed-in user's own astrology profile (Profile A) and, when
 * resolvable, Profile B's MatchProfile record. There is no
 * GET /matching/profiles/:id - Profile B's details can only come from
 * GET /matching/profiles/recents or /family, so a report whose Profile B
 * has aged out of "recents" (and isn't a saved family member) cannot show
 * B's own details; that case is shown honestly rather than guessed. */
export function MatchReportDetailScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteT>();
  const insets = useSafeAreaInsets();
  const { profile: myProfile } = useUserProfile();
  const { reportId } = route.params;

  const [report, setReport] = useState<CompatibilityReport | null>(null);
  const [profileA, setProfileA] = useState<BirthProfile | null>(null);
  const [profileB, setProfileB] = useState<MatchProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  // Plain state (not a ref) so reading it in jumpTo is an ordinary render
  // value, not a ref access - onLayout fires outside render, so updating
  // it there is a normal event-driven setState, same as any other
  // measurement-on-layout pattern.
  const [sectionY, setSectionY] = useState<Partial<Record<SectionId, number>>>({});

  const load = useCallback(() => {
    setError(null);
    Promise.all([
      matchingApi.getReport(reportId),
      astrologyApi.getProfile().catch(() => null),
      matchingApi.getRecentProfiles().catch(() => ({ items: [] as MatchProfile[] })),
      matchingApi.getFamilyProfiles().catch(() => ({ items: [] as MatchProfile[] })),
    ])
      .then(([reportRes, birthProfile, recents, family]) => {
        setReport(reportRes.report);
        setProfileA(birthProfile);
        const match = [...recents.items, ...family.items].find((p) => p.id === reportRes.report.profileBId) ?? null;
        setProfileB(match);
      })
      .catch((e) => setError(asApiError(e).message));
  }, [reportId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));


  const profileAName = myProfile?.name || t('matching.dashboard.you');
  const profileBName = profileB ? `${profileB.firstName} ${profileB.lastName}` : t('matching.report.profileBFallbackName');
  const profileABirthTimeKnown = profileA?.birthTime != null;

  const selfState = useSelfChart(profileABirthTimeKnown, t('matching.report.chartNeedsBirthTimeSelf'));
  const otherState = useOtherChart(
    profileB, profileBName,
    t('matching.report.chartProfileUnresolved'),
    t('matching.report.chartNeedsBirthTimeOther', { name: profileBName }),
  );

  const registerSectionY = (id: SectionId) => (e: LayoutChangeEvent) => {
    const y = e.nativeEvent.layout.y;
    setSectionY((prev) => (prev[id] === y ? prev : { ...prev, [id]: y }));
  };
  const registerSectionYFromNumber = (id: SectionId) => (y: number) => {
    setSectionY((prev) => (prev[id] === y ? prev : { ...prev, [id]: y }));
  };

  const jumpTo = (id: SectionId) => {
    setSectionsOpen(false);
    const y = sectionY[id];
    if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.lg), animated: true });
  };

  const showPdfNotice = () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfNotice(null);
    exportReportPdf(reportId)
      .catch((e) => setPdfNotice(asApiError(e).message || t('matching.report.pdfFailed')))
      .finally(() => setPdfBusy(false));
  };

  const shareCertificate = (calc: MatchCalculationResult) => {
    const recommendation = gunaMilanRecommendation(calc, t);
    const message = t('matching.report.shareSummary', {
      nameA: profileAName,
      nameB: profileBName,
      guna: calc.gunaMilan.totalObtained,
      gunaMax: calc.gunaMilan.totalMax,
      bhava: calc.bhavaMilan.totalObtained,
      bhavaMax: calc.bhavaMilan.totalMax,
      graha: calc.grahaMilan.totalObtained,
      grahaMax: calc.grahaMilan.totalMax,
      recommendation,
    });
    void shareText(message);
  };

  // --- Loading / error / failed states -------------------------------------
  if (error) {
    return (
      <PageContainer>
        <EmptyState icon={Info} title={t('matching.report.couldNotLoad')} actionLabel={t('matching.dashboard.retry')} onAction={load} />
      </PageContainer>
    );
  }
  if (!report) {
    return <PageContainer><ListSkeleton rows={4} /></PageContainer>;
  }
  if (report.reportStatus !== 'completed' || !report.calculationResult) {
    return (
      <PageContainer>
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />
        </View>
        <EmptyState
          icon={Info}
          title={t('matching.report.notReady')}
          description={report.failureReason ?? t('matching.dashboard.calculationFailedGeneric')}
          actionLabel={t('matching.report.back')}
          onAction={() => navigation.goBack()}
        />
      </PageContainer>
    );
  }

  const calc = report.calculationResult;
  const ai = report.aiInterpretations;
  const aiAvailable = ai?.available ?? false;

  const gunaItems: MilanCardItem[] = calc.gunaMilan.kootas.map((k) => ({
    key: k.name,
    name: k.name,
    maxPoints: k.maxPoints,
    obtainedPoints: k.obtainedPoints,
    explanation: ai?.kootaExplanations[k.name] ?? null,
  }));
  const bhavaItems: MilanCardItem[] = calc.bhavaMilan.categories.map((c) => ({
    key: c.name,
    name: c.name,
    maxPoints: c.maxPoints,
    obtainedPoints: c.result.available ? c.result.obtainedPoints : null,
    unavailableReason: c.result.available ? undefined : c.result.reason,
    explanation: ai?.bhavaExplanations[c.name] ?? null,
  }));
  const grahaItems: MilanCardItem[] = calc.grahaMilan.categories.map((c) => ({
    key: c.name,
    name: c.name,
    maxPoints: c.maxPoints,
    obtainedPoints: c.result.available ? c.result.obtainedPoints : null,
    unavailableReason: c.result.available ? undefined : c.result.reason,
    explanation: ai?.grahaExplanations[c.name] ?? null,
  }));

  const certificateId = `PS-${report.id.slice(0, 8).toUpperCase()}`;
  const issueDate = formatDate(report.completedAt ?? report.createdAt);
  const recommendation = gunaMilanRecommendation(calc, t);

  const vedicSunA = selfState.status === 'ready' ? selfState.data.placements.find((p) => p.planet === 'Sun')?.sign ?? null : null;
  const vedicSunB = otherState.status === 'ready' ? otherState.data.placements.find((p) => p.planet === 'Sun')?.sign ?? null : null;
  const ascendantA = selfState.status === 'ready' ? selfState.data.ascendantSign : null;
  const ascendantB = otherState.status === 'ready' ? otherState.data.ascendantSign : null;
  const natalB = profileB?.natal as unknown as NatalSummary | undefined;

  return (
    <PageContainer scroll={false} stars>
      {/* --- Top bar ---------------------------------------------------- */}
      <View style={styles.topBar}>
        <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />
        <Pressable onPress={() => setSectionsOpen(true)} style={styles.sectionsButton} accessibilityRole="button">
          <Text variant="bodySm" weight="semibold">{t('matching.report.sections')}</Text>
          <ChevronDown size={16} color={color.textSecondary} />
        </Pressable>
        <Pressable onPress={showPdfNotice} style={styles.pdfButton} accessibilityRole="button" accessibilityLabel={t('matching.report.downloadPdf')}>
          {pdfBusy ? <ActivityIndicator size="small" color={color.textPrimary} /> : <Download size={16} color={color.textPrimary} />}
          <Text variant="bodySm" weight="semibold">{pdfBusy ? t('matching.report.preparingPdf') : t('matching.report.downloadPdf')}</Text>
        </Pressable>
      </View>

      {!!pdfNotice && (
        <Card style={styles.pdfNoticeCard}>
          <Text variant="bodySm" style={{ flex: 1 }}>{pdfNotice}</Text>
          <Pressable onPress={() => setPdfNotice(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('a11y.close')}>
            <X size={16} color={color.textSecondary} />
          </Pressable>
        </Card>
      )}

      <Modal visible={sectionsOpen} transparent animationType="fade" onRequestClose={() => setSectionsOpen(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setSectionsOpen(false)}>
          <View style={[styles.menuCard, { marginTop: insets.top + 56 }]}>
            {SECTION_IDS.map((id, i) => (
              <View key={id}>
                <Pressable style={styles.menuRow} onPress={() => jumpTo(id)}>
                  <Text variant="bodySm">{t(`matching.report.sectionLabel.${id}`)}</Text>
                  <ChevronRight size={14} color={color.textMuted} />
                </Pressable>
                {i < SECTION_IDS.length - 1 && <FadeDivider />}
              </View>
            ))}
          </View>
        </Pressable>
      </Modal>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }}>
        {/* --- 1. Certificate ------------------------------------------- */}
        <View onLayout={registerSectionY('certificate')}>
          <Card elevated style={{ marginTop: spacing.md, alignItems: 'center', paddingVertical: spacing.xl }}>
            <Text variant="label" tone="accent">{t('matching.report.certificateLabel')}</Text>
            <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
              {profileAName} &amp; {profileBName}
            </Text>
            <Text variant="subtitle" tone="secondary" style={{ marginTop: 2 }}>{t('matching.report.marriageCompatibility')}</Text>

            <View style={styles.gaugeRow}>
              <View style={styles.gaugeCol}>
                <ArcGauge size={88} strokeWidth={8} value={calc.gunaMilan.totalObtained} max={calc.gunaMilan.totalMax} valueTextVariant="title" />
                <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>{t('matching.report.gunaMilan')}</Text>
              </View>
              <View style={styles.gaugeCol}>
                <ArcGauge size={88} strokeWidth={8} value={calc.bhavaMilan.totalObtained} max={calc.bhavaMilan.totalMax} valueTextVariant="title" />
                <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>{t('matching.report.bhavaMilan')}</Text>
              </View>
              <View style={styles.gaugeCol}>
                <ArcGauge size={88} strokeWidth={8} value={calc.grahaMilan.totalObtained} max={calc.grahaMilan.totalMax} valueTextVariant="title" />
                <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>{t('matching.report.grahaMilan')}</Text>
              </View>
            </View>

            <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.lg, textAlign: 'center', paddingHorizontal: spacing.md }}>
              {recommendation}
            </Text>

            <FadeDivider />
            <View style={styles.certMetaRow}>
              <View>
                <Text variant="caption" tone="muted">{t('matching.report.certificateId')}</Text>
                <Text variant="mono">{certificateId}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text variant="caption" tone="muted">{t('matching.report.issueDate')}</Text>
                <Text variant="mono">{issueDate}</Text>
              </View>
            </View>

            <Button
              label={t('matching.report.shareCertificate')}
              variant="secondary"
              icon={Share2}
              onPress={() => shareCertificate(calc)}
              style={{ marginTop: spacing.lg }}
              fullWidth
            />
          </Card>
        </View>

        {/* --- 2. User Details -------------------------------------------- */}
        <View onLayout={registerSectionY('userDetails')} style={{ marginTop: spacing.xl }}>
          <Text variant="title" weight="semibold">{t('matching.report.userDetailsTitle')}</Text>
          <Card elevated style={{ marginTop: spacing.md }}>
            <View style={styles.detailHeaderRow}>
              <Text variant="bodySm" weight="semibold" style={styles.detailLabelCol} />
              <Text variant="bodySm" weight="semibold" style={styles.detailValCol} numberOfLines={1}>{profileAName}</Text>
              <Text variant="bodySm" weight="semibold" style={styles.detailValCol} numberOfLines={1}>{profileBName}</Text>
            </View>
            <FadeDivider />
            {[
              { label: t('matching.report.sunSignVedic'), a: vedicSunA ?? t('matching.report.unknown'), b: vedicSunB ?? t('matching.report.unknown') },
              { label: t('matching.report.sunSignWestern'), a: profileA?.natal.sunSignTropical ?? t('matching.report.unknown'), b: natalB?.sunSignTropical ?? t('matching.report.unknown') },
              { label: t('matching.report.moonSign'), a: profileA?.natal.moonSignSidereal ?? t('matching.report.unknown'), b: natalB?.moonSignSidereal ?? t('matching.report.unknown') },
              { label: t('matching.report.ascendant'), a: ascendantA ?? t('matching.report.unknown'), b: ascendantB ?? t('matching.report.unknown') },
              { label: t('matching.report.dob'), a: profileA ? formatBirthDate(profileA.birthDate) : t('matching.report.unknown'), b: profileB ? formatBirthDate(profileB.birthDate) : t('matching.report.unknown') },
              { label: t('matching.report.place'), a: profileA?.birthPlace ?? t('matching.report.unknown'), b: profileB?.birthPlace ?? t('matching.report.unknown') },
              { label: t('matching.report.timeOfBirth'), a: formatBirthTime(profileA?.birthTime ?? null) ?? t('matching.report.unknown'), b: formatBirthTime(profileB?.birthTime ?? null) ?? t('matching.report.unknown') },
            ].map((row, i, arr) => (
              <View key={row.label}>
                <View style={styles.detailRow}>
                  <Text variant="caption" tone="muted" style={styles.detailLabelCol}>{row.label}</Text>
                  <Text variant="bodySm" style={styles.detailValCol} numberOfLines={2}>{row.a}</Text>
                  <Text variant="bodySm" style={styles.detailValCol} numberOfLines={2}>{row.b}</Text>
                </View>
                {i < arr.length - 1 && <FadeDivider />}
              </View>
            ))}
          </Card>
        </View>

        {/* --- 3. Birth Charts --------------------------------------------- */}
        <BirthChartsSection
          profileAName={profileAName}
          profileBName={profileBName}
          selfState={selfState}
          otherState={otherState}
          onLayout={registerSectionYFromNumber('birthCharts')}
        />

        {/* --- 4/5/6. Guna / Bhava / Graha Milan ---------------------------- */}
        <MilanCarouselSection
          title={t('matching.report.gunaMilanTitle')}
          description={t('matching.report.gunaMilanDescription')}
          totalObtained={calc.gunaMilan.totalObtained}
          totalMax={calc.gunaMilan.totalMax}
          items={gunaItems}
          aiAvailable={aiAvailable}
          onLayout={registerSectionYFromNumber('gunaMilan')}
        />
        <MilanCarouselSection
          title={t('matching.report.bhavaMilanTitle')}
          description={t('matching.report.bhavaMilanDescription')}
          totalObtained={calc.bhavaMilan.totalObtained}
          totalMax={calc.bhavaMilan.totalMax}
          unavailableMax={calc.bhavaMilan.unavailableMax}
          items={bhavaItems}
          aiAvailable={aiAvailable}
          onLayout={registerSectionYFromNumber('bhavaMilan')}
        />
        <MilanCarouselSection
          title={t('matching.report.grahaMilanTitle')}
          description={t('matching.report.grahaMilanDescription')}
          totalObtained={calc.grahaMilan.totalObtained}
          totalMax={calc.grahaMilan.totalMax}
          unavailableMax={calc.grahaMilan.unavailableMax}
          items={grahaItems}
          aiAvailable={aiAvailable}
          onLayout={registerSectionYFromNumber('grahaMilan')}
        />

        {/* --- 7. Much More to Know ------------------------------------------ */}
        <View onLayout={registerSectionY('muchMore')} style={{ marginTop: spacing.xl }}>
          <Text variant="title" weight="semibold">{t('matching.report.muchMoreTitle')}</Text>
          {!aiAvailable ? (
            <Card elevated style={{ marginTop: spacing.md }}>
              <Text variant="bodySm" tone="muted">{t('matching.report.explanationUnavailable')}</Text>
            </Card>
          ) : (
            <>
              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
                <Card elevated style={{ flex: 1 }}>
                  <Text variant="label" tone="accent">{t('matching.report.compatibleNumbers')}</Text>
                  <Text variant="title" weight="semibold" style={{ marginTop: spacing.xs }}>
                    {ai!.muchMoreToKnow.compatibleNumbers.join(', ') || t('matching.report.unavailable')}
                  </Text>
                </Card>
                <Card elevated style={{ flex: 1 }}>
                  <Text variant="label" tone="accent">{t('matching.report.compatibleColours')}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
                    {ai!.muchMoreToKnow.compatibleColours.length === 0 && (
                      <Text variant="bodySm" tone="muted">{t('matching.report.unavailable')}</Text>
                    )}
                    {ai!.muchMoreToKnow.compatibleColours.map((c) => (
                      <View key={c} style={styles.colourChip}>
                        <View style={[styles.colourSwatch, { backgroundColor: colorForName(c) }]} />
                        <Text variant="caption">{c}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              </View>
              {!!ai!.muchMoreToKnow.note && (
                <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm }}>{ai!.muchMoreToKnow.note}</Text>
              )}
              <Card elevated style={{ marginTop: spacing.md }}>
                <Text variant="label" tone="accent">{t('matching.report.karmicConnection')}</Text>
                <Text variant="bodySm" style={{ marginTop: spacing.sm }}>{ai!.karmicConnection}</Text>
              </Card>
            </>
          )}
        </View>

        {/* --- 8. Doshas ------------------------------------------------------ */}
        <View onLayout={registerSectionY('doshas')} style={{ marginTop: spacing.xl }}>
          <Text variant="title" weight="semibold">{t('matching.report.doshasTitle')}</Text>
          {calc.doshas.map((d) => {
            const isMangal = d.name === 'Mangal Dosha';
            const approximate = isMangal && (!calc.dataQuality.profileAFullChartAvailable || !calc.dataQuality.profileBFullChartAvailable);
            return (
              <Card key={d.name} elevated style={{ marginTop: spacing.md }}>
                <View style={styles.doshaHeaderRow}>
                  <View style={styles.doshaAvatars}>
                    <AIAvatar name={profileAName} gender={myProfile?.gender ?? 'prefer-not-to-say'} size={32} />
                    <View style={{ marginLeft: -10 }}>
                      <AIAvatar name={profileBName} gender={profileB ? toAvatarGender(profileB.gender) : 'prefer-not-to-say'} size={32} />
                    </View>
                  </View>
                  <Text variant="subtitle" weight="semibold" style={{ flex: 1, marginLeft: spacing.sm }}>{d.name}</Text>
                  <StatusBadge
                    label={d.presence ? t('matching.report.doshaYes') : t('matching.report.doshaNo')}
                    status={doshaStatus(d)}
                  />
                </View>
                {approximate && (
                  <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>{t('matching.report.doshaApproximate')}</Text>
                )}
                <FadeDivider />
                <Text variant="bodySm" style={{ marginTop: spacing.sm }}>
                  {aiAvailable ? (ai!.doshaExplanations[d.name] ?? d.basis) : d.basis}
                </Text>
              </Card>
            );
          })}
        </View>

        {/* --- 9. Remedies ----------------------------------------------------- */}
        <RemediesSection onLayout={registerSectionY('remedies')} profileAName={profileAName} profileBName={profileBName} />

        {/* --- 10. Founder's Message + Disclaimer ------------------------------- */}
        <View onLayout={registerSectionY('founder')} style={{ marginTop: spacing.xl }}>
          <Text variant="title" weight="semibold">{t('matching.report.founderTitle')}</Text>
          <Card elevated style={{ marginTop: spacing.md }}>
            <Text variant="bodySm">{t('matching.report.founderMessage')}</Text>
            <Text variant="bodySm" weight="semibold" style={{ marginTop: spacing.sm }}>{t('matching.report.founderSignoff')}</Text>
          </Card>
          <Text variant="caption" tone="muted" style={{ marginTop: spacing.lg }}>
            {t('matching.report.disclaimer')}
          </Text>
        </View>
      </ScrollView>
    </PageContainer>
  );
}

/** Honest "not yet available" state: no remedies/mantra/gemstone/charity
 * content exists anywhere in the matching backend today (confirmed by
 * reading server/src/matching/interpretationService.ts's
 * MatchAiInterpretations shape and server/src/routes/gemstone.ts, which is
 * a separate, self-only feature with no "other person" support) - so
 * rather than inventing mantras or charity suggestions client-side, each
 * card says so plainly, with a real link to the existing Gemstone feature
 * for Profile A where that applies. */
function RemediesSection({ onLayout, profileAName, profileBName }: { onLayout: (e: LayoutChangeEvent) => void; profileAName: string; profileBName: string }) {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const [expanded, setExpanded] = useState<number | null>(0);

  const cards = [
    { title: t('matching.report.remedyMantras'), cta: null as null | (() => void) },
    { title: t('matching.report.remedyGemstoneFor', { name: profileAName }), cta: () => navigation.navigate('GemstoneLanding') },
    { title: t('matching.report.remedyGemstoneFor', { name: profileBName }), cta: null },
    { title: t('matching.report.remedyCharity'), cta: null },
  ];

  return (
    <View onLayout={onLayout} style={{ marginTop: spacing.xl }}>
      <Text variant="title" weight="semibold">{t('matching.report.remediesTitle')}</Text>
      {cards.map((c, i) => {
        const isExpanded = expanded === i;
        return (
          <Card key={c.title} elevated style={{ marginTop: spacing.md }} onPress={() => setExpanded(isExpanded ? null : i)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="bodySm" weight="semibold" style={{ flex: 1, marginRight: spacing.sm }}>{c.title}</Text>
              <ChevronDown size={16} color={color.textMuted} style={isExpanded ? { transform: [{ rotate: '180deg' }] } : undefined} />
            </View>
            {isExpanded && (
              <View style={{ marginTop: spacing.sm }}>
                <FadeDivider />
                <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.sm }}>{t('matching.report.remedyUnavailable')}</Text>
                {c.cta && (
                  <Button
                    label={t('matching.report.exploreGemstones')}
                    variant="secondary"
                    size="sm"
                    onPress={c.cta}
                    style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}
                  />
                )}
              </View>
            )}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm, gap: spacing.xs },
  sectionsButton: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
    borderRadius: radius.md, borderWidth: 1, borderColor: color.border, marginLeft: spacing.xs,
  },
  pdfButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs,
    borderRadius: radius.md, borderWidth: 1, borderColor: color.accentBorder, backgroundColor: color.accentMuted, marginLeft: 'auto',
  },
  pdfNoticeCard: {
    flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm, backgroundColor: color.surfaceElevated,
  },
  menuBackdrop: { flex: 1, backgroundColor: color.overlay },
  menuCard: {
    alignSelf: 'flex-end', marginRight: spacing.lg, width: 230, borderRadius: radius.lg,
    backgroundColor: color.surfaceElevated, borderWidth: 1, borderColor: color.border, overflow: 'hidden',
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  gaugeRow: { flexDirection: 'row', marginTop: spacing.lg, gap: spacing.sm },
  gaugeCol: { alignItems: 'center' },
  certMetaRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: spacing.sm },
  detailHeaderRow: { flexDirection: 'row', paddingBottom: spacing.sm },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: spacing.sm },
  detailLabelCol: { flex: 1.1 },
  detailValCol: { flex: 1, paddingRight: spacing.xs },
  doshaHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  doshaAvatars: { flexDirection: 'row' },
  colourChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.surface, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4, borderWidth: 1, borderColor: color.border },
  colourSwatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: color.border },
});
