import React, { useCallback, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Pencil, Plus, ChevronLeft, ChevronRight, RotateCcw, History, Heart, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/PageContainer';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { Button, IconButton } from '../../components/Button';
import { AIAvatar } from '../../components/AIAvatar';
import { ProgressRing } from '../../components/ProgressRing';
import { AIThinkingOverlay } from '../../components/AIThinkingOverlay';
import { color, featureTint, radius, spacing } from '../../theme/tokens';
import { IconBadge } from '../../components/IconBadge';
import { FadeInUp } from '../../components/FadeInUp';
import { Floating } from '../../components/Floating';
import { RootStackParamList } from '../../navigation/types';
import { useUserProfile } from '../../context/UserProfileContext';
import { asApiError } from '../../services/apiRequest';
import {
  matchingApi, MatchProfile, MatchType, MatchWalletBalance,
} from '../../services/matchingApi';
import { SelectProfileSheet } from './SelectProfileSheet';
import { MatchTypeSheet } from './MatchTypeSheet';
import { BuyMatchesSheet } from './BuyMatchesSheet';
import { SELLS_PAID_EXTRAS } from '../../hooks/usePaidExtras';

function toAvatarGender(g: MatchProfile['gender']): 'man' | 'woman' | 'non-binary' | 'prefer-not-to-say' {
  return g === 'unspecified' ? 'prefer-not-to-say' : g;
}

/** Purely cosmetic staged copy shown while POST /matching/compatibility is
 * in flight - this is NOT real server progress (the calculation is a
 * single synchronous call, see server/src/routes/matching.ts), just a more
 * reassuring wait than a blank spinner on something that can take a couple
 * of seconds (deterministic Guna Milan math + an AI interpretation pass). */
function useCosmeticStages(keys: string[]) {
  const { t } = useTranslation();
  const [label, setLabel] = useState<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const start = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    keys.forEach((key, i) => {
      const timer = setTimeout(() => setLabel(t(key)), i * 1100);
      timers.current.push(timer);
    });
  }, [keys, t]);

  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setLabel(null);
  }, []);

  return { label, start, stop };
}

export function MatchDashboardScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile } = useUserProfile();

  const [credits, setCredits] = useState<MatchWalletBalance | null>(null);
  // "View past matches" only appears once there is at least one (a first-time user has none).
  const [hasPast, setHasPast] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<MatchProfile | null>(null);
  const [selectedType, setSelectedType] = useState<MatchType | null>(null);

  const [showSelectProfile, setShowSelectProfile] = useState(false);
  const [showMatchType, setShowMatchType] = useState(false);
  const [showBuySheet, setShowBuySheet] = useState(false);

  const [checking, setChecking] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [failureError, setFailureError] = useState<string | null>(null); // 500 path - offers Retry

  const stages = useCosmeticStages([
    'matching.dashboard.stagePreparingCharts',
    'matching.dashboard.stageCalculatingGunaMilan',
    'matching.dashboard.stageAlmostReady',
  ]);

  const loadCredits = useCallback(() => {
    matchingApi.getCredits().then(setCredits).catch(() => {});
    matchingApi.getReports().then((r) => setHasPast(r.items.length > 0)).catch(() => {});
  }, []);

  useFocusEffect(useCallback(() => { loadCredits(); }, [loadCredits]));

  const canCheck = !!selectedProfile && !!selectedType && !checking;

  const runCheck = async () => {
    if (!selectedProfile || !selectedType) return;
    setValidationError(null);
    setFailureError(null);
    setChecking(true);
    stages.start();
    try {
      const idempotencyKey = `${selectedProfile.id}-${selectedType.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const res = await matchingApi.checkCompatibility({ profileBId: selectedProfile.id, matchType: selectedType.id, idempotencyKey });
      setCredits(res.balance);
      navigation.navigate('MatchReportDetail', { reportId: res.report.id });
    } catch (__err) {
      const err = asApiError(__err);
      if (err.status === 402) {
        if (err.balance) setCredits(err.balance as MatchWalletBalance);
        if (SELLS_PAID_EXTRAS) setShowBuySheet(true);
      } else if (err.status === 400 || err.status === 409) {
        setValidationError(err.message);
      } else {
        setFailureError(err.message || t('matching.dashboard.calculationFailedGeneric'));
      }
    } finally {
      stages.stop();
      setChecking(false);
    }
  };

  const creditsLeft = credits?.availableCredits ?? 0;
  const ringProgress = credits
    ? (credits.totalPurchased > 0 ? credits.availableCredits / credits.totalPurchased : (credits.availableCredits > 0 ? 1 : 0))
    : 0;

  return (
    <PageContainer stars onRefresh={async () => loadCredits()}>
      {/* Back and history share the top row so the long title below gets the full width. */}
      <View style={styles.headerRow}>
        <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />
        {hasPast && (
          <Pressable
            onPress={() => navigation.navigate('MatchPastMatches')}
            style={styles.pastMatchesPill}
            accessibilityRole="button"
          >
            <History size={14} color={color.accent} strokeWidth={1.75} />
            <Text variant="caption" weight="semibold" tone="accent" style={{ marginLeft: 4 }}>
              {t('matching.dashboard.viewPastMatches')}
            </Text>
          </Pressable>
        )}
      </View>
      <FadeInUp>
        <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm }}>{t('matching.dashboard.title')}</Text>
        <Text variant="bodySm" tone="secondary" style={{ marginTop: 2, marginBottom: spacing.md }}>
          {t('matching.dashboard.subtitle')}
        </Text>
        <View style={styles.hero}>
          <Image source={require('../../../assets/explore/lovetest.webp')} style={styles.heroImage} resizeMode="cover" accessibilityIgnoresInvertColors />
          <LinearGradient colors={['rgba(8,12,24,0)', 'rgba(8,12,24,0.55)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
        </View>
      </FadeInUp>

      <Card elevated tint={featureTint.guidance} style={styles.creditCard}>
        <ProgressRing size={64} strokeWidth={8} progress={ringProgress} progressColor={color.gold} trackColor="rgba(242,190,92,0.18)">
          <Text variant="subtitle" weight="semibold" style={{ fontVariant: ['tabular-nums'] }}>{creditsLeft}</Text>
        </ProgressRing>
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <Text variant="bodySm" weight="semibold">
            {t('matching.dashboard.matchesLeft', { count: creditsLeft })}
          </Text>
          {SELLS_PAID_EXTRAS && (<Pressable onPress={() => setShowBuySheet(true)} style={{ marginTop: spacing.xs, alignSelf: 'flex-start' }}>
            <Text variant="caption" weight="semibold" tone="accent">{t('matching.dashboard.buyMoreMatches')}</Text>
          </Pressable>)}
        </View>
      </Card>

      {checking && (
        <Card style={{ marginTop: spacing.md }}>
          <Text variant="label" tone="muted" style={{ marginBottom: spacing.sm }}>{t('matching.dashboard.inProgressTitle')}</Text>
          <AIThinkingOverlay label={stages.label ?? undefined} />
        </Card>
      )}

      <Card elevated tint={featureTint.soulmate} style={{ marginTop: spacing.md }}>
        <Text variant="subtitle" weight="semibold" style={{ marginBottom: spacing.md }}>{t('matching.dashboard.checkCompatibility')}</Text>

        <View style={styles.profilesRow}>
          <View style={styles.profileSlot}>
            <View>
              <AIAvatar name={profile?.name ?? '?'} gender={profile?.gender ?? 'prefer-not-to-say'} size={76} />
              <Pressable
                onPress={() => navigation.navigate('EditProfile')}
                style={styles.pencilBadge}
                accessibilityRole="button"
                accessibilityLabel={t('matching.dashboard.editSelf')}
              >
                <Pencil size={11} color={color.onPrimary} strokeWidth={2.25} />
              </Pressable>
            </View>
            <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>{t('matching.dashboard.you')}</Text>
          </View>

          <View style={styles.connector}>
            <Floating size={34} tint={color.primaryDeep}>
              <LinearGradient colors={[color.primary, color.primaryDeep]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.connectorDot}>
                <Heart size={16} color="#fff" fill="#fff" />
              </LinearGradient>
            </Floating>
          </View>

          <View style={styles.profileSlot}>
            <View>
              {selectedProfile ? (
                <AIAvatar name={`${selectedProfile.firstName} ${selectedProfile.lastName}`} gender={toAvatarGender(selectedProfile.gender)} size={76} />
              ) : (
                <Pressable onPress={() => setShowSelectProfile(true)} style={styles.emptySlot} accessibilityRole="button">
                  <Plus size={24} color={color.accent} strokeWidth={1.75} />
                </Pressable>
              )}
              {selectedProfile && (
                <Pressable
                  onPress={() => setShowSelectProfile(true)}
                  style={styles.pencilBadge}
                  accessibilityRole="button"
                  accessibilityLabel={t('matching.dashboard.editSecondPerson')}
                >
                  <Pencil size={11} color={color.onPrimary} strokeWidth={2.25} />
                </Pressable>
              )}
            </View>
            <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }} numberOfLines={1}>
              {selectedProfile ? selectedProfile.firstName : t('matching.dashboard.selectPerson')}
            </Text>
          </View>
        </View>

        <Pressable onPress={() => setShowMatchType(true)} style={styles.matchTypeRow} accessibilityRole="button">
          <IconBadge icon={Sparkles} tint={featureTint.soulmate} size={34} />
          <Text variant="bodySm" weight={selectedType ? 'semibold' : 'regular'} tone={selectedType ? 'primary' : 'muted'} style={{ flex: 1, marginLeft: spacing.md }}>
            {selectedType ? selectedType.label : t('matching.dashboard.selectMatchType')}
          </Text>
          <ChevronRight size={16} color={color.textMuted} />
        </Pressable>

        {validationError && (
          <Text variant="caption" tone="danger" style={{ marginTop: spacing.sm }}>{validationError}</Text>
        )}
        {failureError && (
          <View style={{ marginTop: spacing.sm }}>
            <Text variant="caption" tone="danger">{failureError}</Text>
            <Button
              label={t('matching.dashboard.retry')}
              variant="secondary"
              icon={RotateCcw}
              size="sm"
              style={{ marginTop: spacing.xs }}
              onPress={runCheck}
            />
          </View>
        )}

        <Button
          label={t('matching.dashboard.checkCompatibilityCta')}
          fullWidth
          disabled={!canCheck}
          loading={checking}
          style={{ marginTop: spacing.lg }}
          onPress={runCheck}
        />
        {!canCheck && !checking && (
          <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>{t('matching.dashboard.checkHint')}</Text>
        )}
      </Card>

      <SelectProfileSheet
        visible={showSelectProfile}
        onClose={() => setShowSelectProfile(false)}
        onSelect={(p) => { setSelectedProfile(p); setShowSelectProfile(false); }}
      />
      <MatchTypeSheet
        visible={showMatchType}
        selectedId={selectedType?.id ?? null}
        onClose={() => setShowMatchType(false)}
        onSelect={(ty) => { setSelectedType(ty); setShowMatchType(false); }}
      />
      <BuyMatchesSheet
        visible={showBuySheet}
        onClose={() => setShowBuySheet(false)}
        onPurchased={(balance) => { setCredits(balance); setShowBuySheet(false); }}
      />
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: spacing.sm },
  pastMatchesPill: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: spacing.sm,
    borderRadius: radius.pill, borderWidth: 1, borderColor: color.accentBorder, backgroundColor: color.accentMuted,
    marginTop: 4,
  },
  hero: { height: 118, borderRadius: radius.xl, overflow: 'hidden', marginBottom: spacing.md, borderWidth: 1, borderColor: 'rgba(240,141,181,0.3)', backgroundColor: '#15112F' },
  heroImage: { width: '100%', height: '100%' },
  connector: { marginHorizontal: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  connectorDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  creditCard: { flexDirection: 'row', alignItems: 'center' },
  profilesRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  profileSlot: { alignItems: 'center', width: 104 },
  emptySlot: {
    width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(240,141,181,0.6)',
    backgroundColor: 'rgba(240,141,181,0.08)', alignItems: 'center', justifyContent: 'center',
  },
  pencilBadge: {
    position: 'absolute', bottom: -2, right: -2, width: 22, height: 22, borderRadius: 11,
    backgroundColor: color.accent, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: color.bg,
  },
  matchTypeRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: spacing.sm, paddingRight: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(240,141,181,0.3)', backgroundColor: 'rgba(240,141,181,0.07)',
  },
});
