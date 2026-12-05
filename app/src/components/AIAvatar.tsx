import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color } from '../theme/tokens';
import { Text } from './Text';
import { Gender } from '../context/UserProfileContext';

const palette: Record<Gender, { bg: string; border: string; fg: string }> = {
  woman: { bg: 'rgba(215, 199, 255, 0.14)', border: 'rgba(215, 199, 255, 0.4)', fg: color.highlight },
  man: { bg: color.secondaryMuted, border: 'rgba(102, 217, 195, 0.4)', fg: color.secondary },
  'non-binary': { bg: color.accentMuted, border: color.accentBorder, fg: color.accent },
  'prefer-not-to-say': { bg: color.surfaceElevated, border: color.border, fg: color.textSecondary },
};

type Props = {
  name: string;
  gender: Gender;
  size?: number;
};

/** The person's initial on a tinted circle (used to tell the two profiles apart in compatibility matching). */
export function AIAvatar({ name, gender, size = 72 }: Props) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const tones = palette[gender];

  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: tones.bg, borderColor: tones.border }]}>
      <Text style={{ fontSize: size * 0.38, color: tones.fg, fontWeight: '600' }}>{initial}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});
