import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { ChevronRight, Orbit } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/Card';
import { IconBadge } from '../../components/IconBadge';
import { Text } from '../../components/Text';
import { Button } from '../../components/Button';
import { color, featureTint, radius, spacing } from '../../theme/tokens';
import { degreeReadout } from '../../utils/astrology';
import { NotableTransit } from './homeSections';

/** "Today's transits" table with a detail sheet for the tapped planet. Renders nothing when there are none. */
const GLYPH: Record<string, string> = {
  Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃', Saturn: '♄', Rahu: '☊', Ketu: '☋', Uranus: '♅', Neptune: '♆', Pluto: '♇',
};
const PLANET_TINT: Record<string, string> = {
  Sun: '#E8B85C', Moon: '#C9D3F2', Mercury: '#7BD3A1', Venus: '#F08DB5', Mars: '#F2796B', Jupiter: '#F0C26A', Saturn: '#9AA4C7', Rahu: '#A78BFA', Ketu: '#A78BFA',
};

export function TransitsCard({ transits }: { transits: NotableTransit[] }) {
  const { t } = useTranslation();
  const [selectedTransit, setSelectedTransit] = React.useState<NotableTransit | null>(null);
  if (transits.length === 0) return null;
  return (
    <>
    <Card elevated tint={featureTint.astrology} style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>
              <View style={styles.titleRow}>
                <IconBadge icon={Orbit} tint={featureTint.astrology} size={32} round />
                <Text variant="label" tone="accent" style={{ marginLeft: spacing.sm }}>{t('home.todaysTransits')}</Text>
              </View>
              <View style={styles.transitHeaderRow}>
                <Text variant="caption" tone="muted" style={{ flex: 1.1 }}>{t('home.transitBody')}</Text>
                <Text variant="caption" tone="muted" style={{ flex: 1 }}>{t('home.transitSign')}</Text>
                <Text variant="caption" tone="muted" style={{ flex: 1, textAlign: 'right' }}>{t('home.transitDegree')}</Text>
              </View>
              {transits.map((p) => (
                <Pressable accessibilityRole="button" key={p.body} style={styles.transitRow} onPress={() => setSelectedTransit(p)}>
                  <View style={[styles.bodyCell, { flex: 1.1 }]}>
                    <View style={[styles.glyph, { backgroundColor: `${PLANET_TINT[p.body] ?? '#A6A0FF'}26` }]}>
                      <Text variant="bodySm" style={{ color: PLANET_TINT[p.body] ?? color.accent }}>{GLYPH[p.body] ?? '✦'}</Text>
                    </View>
                    <Text variant="bodySm" tone="secondary" style={{ marginLeft: spacing.sm }}>{p.body}</Text>
                  </View>
                  <Text variant="bodySm" weight="semibold" style={{ flex: 1 }}>{p.sign}</Text>
                  <Text
                    variant="bodySm"
                    tone="muted"
                    style={{ flex: 1, fontVariant: ['tabular-nums'], textAlign: 'right' }}
                  >
                    {degreeReadout(p.longitude)} {p.retrograde ? 'R' : ''}
                  </Text>
                  <ChevronRight size={14} color={color.textMuted} style={{ marginLeft: 4 }} />
                </Pressable>
              ))}
            </Card>

          <Modal
            visible={!!selectedTransit}
            transparent
            animationType="fade"
            onRequestClose={() => setSelectedTransit(null)}
          >
            <Pressable accessibilityRole="button" style={styles.modalBackdrop} onPress={() => setSelectedTransit(null)}>
              <Pressable accessibilityRole="button" style={styles.modalSheet} onPress={() => {}}>
                {selectedTransit && (
                  <>
                    <Text variant="label" tone="accent">{selectedTransit.body.toUpperCase()}</Text>
                    <Text variant="title" weight="semibold" style={{ marginTop: 4 }}>
                      {selectedTransit.sign} {degreeReadout(selectedTransit.longitude)}
                    </Text>
                    <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.sm }}>
                      {selectedTransit.retrograde
                        ? t('home.transitRetrograde', { body: selectedTransit.body })
                        : t('home.transitDirect', { body: selectedTransit.body })}
                    </Text>
                    <Text variant="caption" tone="muted" style={{ marginTop: spacing.md }}>
                      {t('home.transitNote', { body: selectedTransit.body })}
                    </Text>
                    <Button
                      label={t('common.close')}
                      variant="secondary"
                      onPress={() => setSelectedTransit(null)}
                      style={{ marginTop: spacing.lg }}
                    />
                  </>
                )}
              </Pressable>
            </Pressable>
          </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  iconBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: featureTint.astrology.soft, alignItems: 'center', justifyContent: 'center' },
  bodyCell: { flexDirection: 'row', alignItems: 'center' },
  glyph: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  transitHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: color.borderSubtle,
    marginBottom: 4,
  },
  transitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.borderSubtle,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: color.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalSheet: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: color.surfaceElevated,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    padding: spacing.lg,
  },
});
