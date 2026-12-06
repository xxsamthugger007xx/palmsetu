import React from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronRight, LucideIcon } from 'lucide-react-native';
import { IconBadge } from '../../components/IconBadge';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { color, spacing } from '../../theme/tokens';

type Props = {
  icon: LucideIcon;
  label: string;
  description?: string;
  destructive?: boolean;
  onPress?: () => void;
  /** This row's own color identity (e.g. each settings group gets a
   * distinct tint), so a long flat list of gray icons reads as categorized
   * at a glance. Ignored when `destructive` is set. */
  tint?: { solid: string; soft: string };
};

export function SettingsRow({ icon: Icon, label, description, destructive, onPress, tint }: Props) {
  return (
    <Card onPress={onPress} style={styles.row} padded={false}>
      <View style={styles.inner}>
        <IconBadge icon={Icon} tint={destructive ? color.danger : tint ?? color.textSecondary} size={38} />
        <View style={{ flex: 1, marginLeft: spacing.md }}>
          <Text variant="bodySm" weight="medium" tone={destructive ? 'danger' : 'primary'}>{label}</Text>
          {description && <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>{description}</Text>}
        </View>
        <View style={styles.chevron}><ChevronRight size={14} color={color.textSecondary} /></View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    marginBottom: 1,
    borderRadius: 0,
    borderWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(190, 205, 255, 0.09)',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  chevron: {
    width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  iconWrapDanger: {
    backgroundColor: color.dangerMuted,
  },
});
