import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Check, Heart } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Text';
import { color, radius, spacing } from '../../theme/tokens';
import { matchingApi, MatchType } from '../../services/matchingApi';

/**
 * Match-type picker. Only one type exists today (Marriage / Kundali
 * Match), fetched from GET /matching/types rather than hardcoded, so a
 * second type later is purely a new row - no redesign. Deliberately a
 * plain list, tap-to-select-and-close (no separate confirm step), since a
 * single-item list has nothing to confirm.
 */
export function MatchTypeSheet({
  visible,
  selectedId,
  onClose,
  onSelect,
}: {
  visible: boolean;
  selectedId: string | null;
  onClose: () => void;
  onSelect: (type: MatchType) => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [types, setTypes] = useState<MatchType[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    matchingApi.getTypes().then((res) => setTypes(res.items)).catch(() => setError(t('matching.matchType.couldNotLoad')));
  }, [visible, t]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('a11y.close')}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.grabber} />
          <View style={styles.headerRow}>
            <Text variant="title" weight="semibold">{t('matching.matchType.title')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.closeButton}>
              <X size={18} color={color.textSecondary} />
            </Pressable>
          </View>

          {types === null && !error && <ActivityIndicator color={color.accent} style={{ marginTop: spacing.lg }} />}
          {error && <Text variant="bodySm" tone="danger" style={{ marginTop: spacing.md, textAlign: 'center' }}>{error}</Text>}

          <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
            {types?.map((type) => {
              const isSelected = type.id === selectedId;
              return (
                <Pressable
                  key={type.id}
                  onPress={() => onSelect(type)}
                  style={[styles.row, isSelected && styles.rowSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View style={styles.iconWrap}>
                    <Heart size={16} color={color.accent} strokeWidth={1.75} />
                  </View>
                  <Text variant="bodySm" weight="semibold" style={{ flex: 1, marginLeft: spacing.sm }}>{type.label}</Text>
                  {isSelected && <Check size={18} color={color.accent} strokeWidth={2} />}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: '#15112A',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderColor: color.border,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: color.border, alignSelf: 'center', marginBottom: spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceHover },
  row: {
    flexDirection: 'row', alignItems: 'center', padding: spacing.md,
    borderRadius: radius.lg, borderWidth: 1, borderColor: color.border, backgroundColor: color.surface,
  },
  rowSelected: { borderColor: color.accent, backgroundColor: 'rgba(145, 132, 217, 0.14)' },
  iconWrap: {
    width: 32, height: 32, borderRadius: radius.md, backgroundColor: color.accentMuted,
    alignItems: 'center', justifyContent: 'center',
  },
});
