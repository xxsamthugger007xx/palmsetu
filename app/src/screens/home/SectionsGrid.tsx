import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { StatusBadge } from '../../components/StatusBadge';
import { color, featureTint, radius, spacing, typography } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { sections, orderSectionsForFocus } from './homeSections';
import { useUserProfile } from '../../context/UserProfileContext';
import { useFeatureFlags } from '../../context/FeatureFlagsContext';

/** Maps a home section id to the server feature flag that gates it (see
 * server/src/data/featureFlags.ts) - sections with no entry here are never
 * hidden by a flag. */
const SECTION_FLAG: Record<string, string> = {
  soulmate: 'soulmateSketch',
  lovetest: 'relationships',
  moonsign: 'moonSign',
  western: 'moonSign',
};

/** The "Explore" grid of feature tiles. */
const TILE_TINT: Record<string, keyof typeof featureTint> = {
  palm: 'palm', tarot: 'tarot', astrology: 'astrology', western: 'astrology', moonsign: 'astrology', dailyreport: 'astrology',
  lovetest: 'soulmate', soulmate: 'soulmate', aichat: 'guidance', myreports: 'guidance',
};

/** Illustrated artwork on top of each tile (golden line art on a night sky). Tiles without art get a soft gradient with their icon. */
const ART: Record<string, number> = {
  dailyreport: require('../../../assets/explore/dailyreport.webp'),
  moonsign: require('../../../assets/explore/moonsign.webp'),
  astrology: require('../../../assets/explore/astrology.webp'),
  palm: require('../../../assets/explore/palm.webp'),
  tarot: require('../../../assets/explore/tarot.webp'),
  western: require('../../../assets/explore/western.webp'),
  lovetest: require('../../../assets/explore/lovetest.webp'),
  soulmate: require('../../../assets/explore/soulmate.webp'),
};

const GROUPS: { key: string; ids: string[] }[] = [
  { key: 'readings', ids: ['palm', 'tarot', 'astrology', 'western'] },
  { key: 'daily', ids: ['dailyreport', 'moonsign'] },
  { key: 'connection', ids: ['lovetest', 'soulmate'] },
  { key: 'tools', ids: ['aichat', 'myreports'] },
];

/** The "Explore" tiles, grouped under small headings. Groups (and tiles inside them) lead with what the person said they care about. */
export function SectionsGrid() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile } = useUserProfile();
  const { isEnabled } = useFeatureFlags();
  const visibleSections = sections.filter((s) => !SECTION_FLAG[s.id] || isEnabled(SECTION_FLAG[s.id]));
  const ordered = orderSectionsForFocus(visibleSections, profile?.focus);
  const rank = (ids: string[]) => Math.min(...ids.map((id) => ordered.findIndex((s) => s.id === id)).filter((i) => i >= 0), 999);
  const groups = [...GROUPS].sort((x, y) => rank(x.ids) - rank(y.ids));
  return (
    <View>
      {groups.map((g) => {
        const tiles = ordered.filter((s) => g.ids.includes(s.id));
        if (tiles.length === 0) return null;
        return (
          <View key={g.key} style={{ marginBottom: spacing.lg }}>
            <View style={styles.groupHeader}>
              <Text variant="label" style={styles.groupLabel}>{t(`home.groups.${g.key}`)}</Text>
              <LinearGradient colors={['rgba(242,190,92,0.55)', 'rgba(242,190,92,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.groupLine} />
              <View style={styles.diamond} />
            </View>
            <View style={styles.grid}>
              {tiles.map((s) => {
                const tint = featureTint[TILE_TINT[s.id] ?? 'guidance'];
                return (
                  <Card key={s.id} padded={false} tint={tint} style={styles.tile} onPress={() => s.navigate(navigation)}>
                    <View style={styles.art}>
                      {ART[s.id] ? (
                        <Image source={ART[s.id]} style={styles.artImage} resizeMode="cover" accessibilityIgnoresInvertColors />
                      ) : (
                        <LinearGradient colors={['#2A1F5C', '#12122B']} style={[styles.artImage, styles.artFallback]}>
                          <s.icon size={34} color={tint.solid} strokeWidth={1.5} />
                        </LinearGradient>
                      )}
                      {s.comingSoon && <View style={styles.badge}><StatusBadge label={t('common.comingSoon')} status="neutral" /></View>}
                    </View>
                    <View style={styles.tileText}>
                      <Text style={styles.tileTitle}>{t(`home.sections.${s.id}.title`)}</Text>
                      <Text variant="caption" tone="secondary" style={{ marginTop: 3 }}>{t(`home.sections.${s.id}.description`)}</Text>
                    </View>
                  </Card>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  groupHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  groupLabel: { color: color.gold, letterSpacing: 2.2, marginRight: spacing.sm },
  groupLine: { flex: 1, height: 1 },
  diamond: { width: 6, height: 6, backgroundColor: color.gold, transform: [{ rotate: '45deg' }], marginLeft: -3, opacity: 0.9 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { width: '48%', overflow: 'hidden' },
  art: { height: 92, backgroundColor: '#15112F' },
  artImage: { width: '100%', height: '100%' },
  artFallback: { alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 8, right: 8 },
  tileText: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.md, minHeight: 74 },
  tileTitle: { fontFamily: typography.fontFamily.serif, fontSize: 17, lineHeight: 22, color: color.textPrimary },
});
