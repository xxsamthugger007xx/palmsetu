import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Bell } from 'lucide-react-native';
import { spacing } from '../theme/tokens';
import { color } from '../theme/tokens';
import { Text } from './Text';
import { IconButton } from './Button';

type Props = {
  greeting: string;
  name: string;
  /** Tapping the greeting and name. */
  onNamePress?: () => void;
  onNotificationsPress?: () => void;
  hasNotifications?: boolean;
  /** One line under the name: "today for you". */
  subtitle?: string | null;
  /** Small element shown before the bell (e.g. the streak flame). */
  trailing?: React.ReactNode;
};

export function AppHeader({ greeting, name, onNamePress, onNotificationsPress, hasNotifications, subtitle, trailing }: Props) {
  return (
    <View style={{ marginBottom: spacing.lg }}>
    <View style={styles.row}>
      <Pressable accessibilityRole="button" onPress={onNamePress} style={styles.identity}>
        <View>
          <Text variant="bodySm" tone="secondary">{greeting}</Text>
          <Text variant="display" weight="semibold">{name}</Text>
        </View>
      </Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {trailing}
        <View>
          <IconButton icon={Bell} onPress={onNotificationsPress} tone={color.textSecondary} />
          {hasNotifications && <View style={styles.dot} />}
        </View>
      </View>
    </View>
    {!!subtitle && (
      <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.sm }} numberOfLines={2}>{subtitle}</Text>
    )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  dot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: color.secondary,
    borderWidth: 1.5,
    borderColor: color.bg,
  },
});
