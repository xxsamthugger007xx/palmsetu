import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleProp, View, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { color } from '../theme/tokens';

/** Lets a logo or badge hover gently with a soft breathing glow behind it. Still when "reduce motion" is on. */
export function Floating({ children, size, tint = color.primary, style }: {
  children: React.ReactNode; size: number; tint?: string; style?: StyleProp<ViewStyle>;
}) {
  const still = useReduceMotion();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) { v.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [still, v]);

  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center' }, style]}>
      {/* Two faint rings read as a glow without needing blur or shadows (which Android draws poorly). */}
      {[1.34, 1.16].map((spread, i) => (
        <Animated.View
          key={spread}
          pointerEvents="none"
          style={{
            position: 'absolute', width: size * spread, height: size * spread, borderRadius: size * spread,
            backgroundColor: tint,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: i ? [0.1, 0.2] : [0.04, 0.12] }),
            transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.05] }) }],
          }}
        />
      ))}
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [3, -5] }) }] }}>
        {children}
      </Animated.View>
    </View>
  );
}
