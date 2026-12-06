import React, { useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, ViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { color, radius, spacing } from '../theme/tokens';

type Props = ViewProps & {
  elevated?: boolean;
  padded?: boolean;
  onPress?: () => void;
  /** A feature colour (see featureTint): washes the card with that hue and tints its border and top edge. */
  tint?: { solid: string; soft: string };
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** The soft sheen behind every card: a diagonal wash of the card's hue plus a bright hairline along the top edge. */
function Sheen({ tint, elevated }: { tint?: Props['tint']; elevated: boolean }) {
  const hue = tint?.solid ?? '#8A7CFF';
  return (
    <>
      <LinearGradient
        pointerEvents="none"
        colors={[`${hue}${tint ? '2E' : elevated ? '1F' : '14'}`, `${hue}00`]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={styles.sheen}
      />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(255,255,255,0)', tint ? `${hue}99` : 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.topEdge}
      />
    </>
  );
}

export function Card({ elevated = false, padded = true, style, children, onPress, tint, ...rest }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);
  const press = (to: number) => Animated.spring(scale, { toValue: to, speed: 40, bounciness: 6, useNativeDriver: true }).start();
  if (onPress) {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={() => { setPressed(true); press(0.97); }}
        onPressOut={() => { setPressed(false); press(1); }}
        accessibilityRole="button"
        style={[
          styles.base,
          elevated ? styles.elevated : styles.flat,
          padded && styles.padded,
          pressed && styles.pressed,
          style as any,
          tint && { borderColor: `${tint.solid}40` },
          { transform: [{ scale }] },
        ]}
        {...(rest as any)}
      >
        <Sheen tint={tint} elevated={elevated} />
        {children}
      </AnimatedPressable>
    );
  }

  return (
    <View
      style={[styles.base, elevated ? styles.elevated : styles.flat, padded && styles.padded, tint && { borderColor: `${tint.solid}40` }, style]}
      {...rest}
    >
      <Sheen tint={tint} elevated={elevated} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  sheen: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: radius.lg - 1 },
  topEdge: { position: 'absolute', left: 18, right: 18, top: 0, height: 1 },
  // Frosted glass: a see-through tint so the night sky and stars show behind the card, a light edge, and (on the web
  // preview, where it is cheap) a real background blur. Phones keep the tint without blur so scrolling stays smooth.
  flat: {
    backgroundColor: 'rgba(20, 26, 48, 0.58)',
    borderColor: 'rgba(190, 205, 255, 0.15)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(16px) saturate(140%)' } as object) : null),
  },
  elevated: {
    backgroundColor: 'rgba(30, 38, 72, 0.64)',
    borderColor: 'rgba(200, 212, 255, 0.2)',
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(18px) saturate(150%)' } as object) : null),
  },
  padded: {
    padding: spacing.md,
  },
  pressed: {
    backgroundColor: 'rgba(60, 72, 120, 0.6)',
  },
});
