import { Floating } from '../../components/Floating';
import { Shine } from '../../components/Shine';
import { tr } from '../../utils/tr';
import React, { useState } from 'react';
import { usePalmImageUrl } from '../../hooks/usePalmImageUrl';
import { StyleSheet, View, Image } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { ScanLine, FileText, ImageOff } from 'lucide-react-native';
import { PageContainer } from '../../components/PageContainer';
import { SectionHeader } from '../../components/SectionHeader';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmationModal } from '../../components/ConfirmationModal';
import { FadeInUp } from '../../components/FadeInUp';
import { color, featureTint, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { palmApi } from '../../services/palmApi';
import { PalmReading } from '../../types/palm';
import { appLocale } from '../../utils/locale';

const PREVIEW_SECTION_ORDER = ['heartLine', 'headLine', 'lifeLine', 'fateLine'];

export function PalmHubScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [profile, setProfile] = useState<PalmReading | null>(null);
  const heroImageUrl = usePalmImageUrl(profile?.id, !!profile?.hasStoredImage);
  const [loaded, setLoaded] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [confirmRescan, setConfirmRescan] = useState(false);

  const loadProfile = React.useCallback(async () => {
    await palmApi.getProfile()
      .then((p) => { setProfile(p); setImageFailed(false); })
      .catch(() => setProfile(null))
      .finally(() => setLoaded(true));
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  if (!loaded) {
    return <PageContainer onRefresh={loadProfile}><View /></PageContainer>;
  }

  // Returning user: shows the permanent saved profile every visit - never
  // auto-regenerates. "Scan Another Palm" is still available (with
  // confirmation), but it always replaces the active profile rather than
  // silently re-triggering AI generation on its own.
  if (profile) {
    const sections = [...profile.freeReading.sections].sort((a, b) => {
      const ai = PREVIEW_SECTION_ORDER.indexOf(a.sectionKey ?? '');
      const bi = PREVIEW_SECTION_ORDER.indexOf(b.sectionKey ?? '');
      if (ai === -1 && bi === -1) return 0;
      if (ai === -1) return 1;
      if (bi === -1) return -1;
      return ai - bi;
    });

    return (
      <PageContainer onRefresh={loadProfile}>
        {/* Deliberately not placed in the top-right corner of this row - the
            globally-mounted UpgradeButton (see RootNavigator.tsx) is a fixed
            overlay pinned to that exact spot on every screen, so anything
            else rendered there collides with it. The History action lives
            on the "Analysis sections" header below instead. */}
        <FadeInUp>
          <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm }}>{t('palm.profileTitle')}</Text>
          <Text variant="bodySm" tone="secondary" style={{ marginTop: 4, marginBottom: spacing.lg }}>
            {t('palm.profileSubtitle')}
          </Text>
        </FadeInUp>

        <FadeInUp delay={80}>
        {profile.hasStoredImage && !imageFailed && !!heroImageUrl ? (
          <Image
            source={{ uri: heroImageUrl }}
            accessibilityLabel={tr('a11y.palmPhoto')}
            style={styles.heroImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          // Either this reading predates photo storage (an older scan, saved
          // before the app persisted the original image), or the stored file
          // could not be loaded - never shown as a blank gap or a broken
          // image icon, always an honest explanation of why there's nothing
          // to display here.
          <View style={styles.heroImageFallback}>
            <ImageOff size={22} color={color.textMuted} strokeWidth={1.5} />
            <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs, textAlign: 'center' }}>
              {t('palm.photoUnavailable')}
            </Text>
          </View>
        )}
        </FadeInUp>

        <FadeInUp delay={150}>
        <Card elevated style={{ marginTop: spacing.md, borderColor: featureTint.palm.soft }}>
          <View style={styles.metaRow}>
            <View>
              <Text variant="label" tone="muted">{t('palm.handLabel')}</Text>
              <Text variant="bodySm" weight="semibold" style={{ marginTop: 2 }}>
                {profile.analysis.hand === 'unknown' ? t('palm.handNotSpecified') : profile.analysis.hand === 'left' ? t('palm.handLeft') : t('palm.handRight')}
              </Text>
            </View>
            <View>
              <Text variant="label" tone="muted">{t('palm.scanDateLabel')}</Text>
              <Text variant="bodySm" weight="semibold" style={{ marginTop: 2 }}>
                {new Date(profile.createdAt).toLocaleDateString(appLocale(), { year: 'numeric', month: 'short', day: 'numeric' })}
              </Text>
            </View>
            <View>
              <Text variant="label" tone="muted">{t('palm.statusLabel')}</Text>
              <View style={{ marginTop: 2 }}>
                <StatusBadge label={t('palm.statusSaved')} status="success" />
              </View>
            </View>
          </View>
        </Card>
        </FadeInUp>

        <FadeInUp delay={220}>
        <View style={{ marginTop: spacing.xl }}>
          <SectionHeader
            title={t('palm.analysisSectionsTitle')}
            action={t('palm.viewHistory')}
            onActionPress={() => navigation.navigate('PalmHistory')}
          />
          {sections.length === 0 ? (
            <Text variant="bodySm" tone="muted">{t('palm.noSectionsMatched')}</Text>
          ) : (
            sections.map((s) => (
              <Card key={s.sectionKey ?? s.title} style={styles.sectionRow}>
                <View style={[styles.sectionAccent, { backgroundColor: featureTint.palm.solid }]} />
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text variant="bodySm" weight="semibold">{s.title}</Text>
                  <Text variant="caption" tone="muted" style={{ marginTop: 2 }} numberOfLines={2}>{s.text}</Text>
                </View>
              </Card>
            ))
          )}
        </View>
        </FadeInUp>

        <FadeInUp delay={280}>
        <Button
          label={t('palm.viewCompleteReport')}
          icon={FileText}
          fullWidth
          style={{ marginTop: spacing.lg }}
          onPress={() => navigation.navigate('PalmReport', { readingId: profile.id })}
        />

        <Button
          label={t('palm.scanAnother')}
          icon={ScanLine}
          variant="secondary"
          fullWidth
          style={{ marginTop: spacing.sm }}
          onPress={() => setConfirmRescan(true)}
        />
        </FadeInUp>

        <ConfirmationModal
          visible={confirmRescan}
          title={t('palm.scanAnotherConfirmTitle')}
          description={t('palm.scanAnotherConfirmDesc')}
          confirmLabel={t('palm.scanAnother')}
          destructive
          onConfirm={() => {
            setConfirmRescan(false);
            navigation.navigate('PalmIntro', { allowRescan: true });
          }}
          onCancel={() => setConfirmRescan(false)}
        />
      </PageContainer>
    );
  }

  // First-time user: no palm profile yet - this is the only point in the
  // app where a scan can be started without going through the Profile
  // screen's confirmed-rescan flow.
  return (
    <PageContainer onRefresh={loadProfile}>
      <FadeInUp>
        <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm }}>{t('palm.scanTitle')}</Text>
        <Text variant="bodySm" tone="secondary" style={{ marginTop: 4, marginBottom: spacing.lg }}>
          {t('palm.scanSubtitle')}
        </Text>
      </FadeInUp>

      <FadeInUp delay={100}>
        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
          {/* The app logo. Its source has white corners outside the rounded square, so it is clipped a touch inside. */}
          <Floating size={176} style={{ paddingVertical: spacing.md }}>
            <View style={styles.logo}>
              <Image source={require('../../../assets/icon.png')} style={styles.logoImage} accessibilityIgnoresInvertColors accessibilityLabel="Palm Setu" />
              <Shine />
            </View>
          </Floating>
          <Text variant="caption" tone="muted" style={{ marginTop: spacing.sm, textAlign: 'center' }}>{t('palm.heroNote')}</Text>
        </View>
      </FadeInUp>

      <FadeInUp delay={180}>
      <Card elevated style={{ borderColor: featureTint.palm.soft }}>
        <View style={styles.row}>
          <View style={[styles.iconWrap, { backgroundColor: featureTint.palm.soft }]}>
            <ScanLine size={20} color={featureTint.palm.solid} strokeWidth={1.75} />
          </View>
          <View style={{ flex: 1, marginLeft: spacing.md }}>
            <Text variant="bodySm" weight="semibold">{t('palm.newReadingTitle')}</Text>
            <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
              {t('palm.newReadingDesc')}
            </Text>
          </View>
        </View>
        <Button label={t('palm.scanMyPalm')} icon={ScanLine} fullWidth style={{ marginTop: spacing.md }} onPress={() => navigation.navigate('PalmIntro')} />
      </Card>
      </FadeInUp>

      <FadeInUp delay={260}>
        <View style={{ marginTop: spacing.xl }}>
          <EmptyState icon={FileText} title={t('palm.emptyTitle')} description={t('palm.emptyDesc')} />
        </View>
      </FadeInUp>
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  logo: { width: 176, height: 176, borderRadius: 42, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  logoImage: { width: 182, height: 182 },
  row: { flexDirection: 'row', alignItems: 'center' },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: color.accentMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroImage: {
    width: '100%',
    height: 320,
    borderRadius: radius.lg,
    marginTop: spacing.md,
    backgroundColor: color.surfaceElevated,
  },
  heroImageFallback: {
    width: '100%',
    height: 160,
    borderRadius: radius.lg,
    marginTop: spacing.md,
    backgroundColor: color.surfaceElevated,
    borderWidth: 1,
    borderColor: color.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionRow: {
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  sectionAccent: {
    width: 3,
    borderRadius: 2,
  },
});
