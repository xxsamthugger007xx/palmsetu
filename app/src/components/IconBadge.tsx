import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LucideIcon } from 'lucide-react-native';
import { color } from '../theme/tokens';

/**
 * The app's one icon mark: a small glass tile. The feature colour fades in diagonally, the rim is lit in that colour
 * and a soft highlight sits across the top, so icons look like gems instead of flat grey squares. Use this instead of
 * hand-rolling an icon box.
 */
export function IconBadge({ icon: Icon, tint, size = 38, round = false, muted = false }: {
  icon: LucideIcon;
  /** A feature colour (see featureTint) or any hex. Defaults to the app's violet. */
  tint?: string | { solid: string };
  size?: number;
  round?: boolean;
  /** Greyed (empty and error states). */
  muted?: boolean;
}) {
  const hue = muted ? '#8C96B2' : typeof tint === 'string' ? tint : tint?.solid ?? color.accent;
  const radius = round ? size / 2 : Math.round(size * 0.34);
  return (
    <LinearGradient
      colors={[hue + '55', hue + '14']}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={[styles.tile, { width: size, height: size, borderRadius: radius, borderColor: hue + '66' }]}
    >
      <View style={[styles.sheen, { top: 2, left: size * 0.14, right: size * 0.14, height: size * 0.3, borderRadius: size * 0.15 }]} />
      <Icon size={Math.round(size * 0.47)} color={hue} strokeWidth={1.8} />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  tile: { borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  sheen: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.14)' },
});
