import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { color } from '../theme/tokens';
import { useReduceMotion } from '../hooks/useReduceMotion';

type Star = { x: number; y: number; size: number; gold: boolean; delay: number; period: number };

// A fixed pseudo-random sky (same every launch, so it never "jumps"), spread over a tall area.
function makeStars(count: number): Star[] {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  return Array.from({ length: count }, () => ({
    x: rnd() * 100, y: rnd() * 100, size: 1.2 + rnd() * 2.6, gold: rnd() < 0.22, delay: rnd() * 2600, period: 1800 + rnd() * 2600,
  }));
}

function Twinkle({ star, still }: { star: Star; still: boolean }) {
  const o = useRef(new Animated.Value(still ? 0.65 : 0.2)).current;
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(star.delay),
        Animated.timing(o, { toValue: 1, duration: star.period / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(o, { toValue: 0.15, duration: star.period / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    // A slow float up and down, so the sky feels alive rather than just blinking.
    const float = Animated.loop(Animated.sequence([
      Animated.timing(drift, { toValue: 1, duration: 5000 + star.period, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(drift, { toValue: 0, duration: 5000 + star.period, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    float.start();
    return () => { loop.stop(); float.stop(); };
  }, [still]);
  return (
    <Animated.View
      style={{
        position: 'absolute', left: `${star.x}%`, top: `${star.y}%`, width: star.size, height: star.size, borderRadius: star.size,
        backgroundColor: star.gold ? color.gold : '#ffffff', opacity: o,
        transform: [
          { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -10 - star.size * 3] }) },
          { scale: o.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.5] }) },
        ],
        shadowColor: star.gold ? color.gold : '#fff', shadowOpacity: 0.9, shadowRadius: star.size * 2, shadowOffset: { width: 0, height: 0 },
      }}
    />
  );
}

/** An occasional streak across the sky. */
function ShootingStar({ still }: { still: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  const spot = useRef({ x: 8 + Math.random() * 40, y: 4 + Math.random() * 30 }).current;
  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(3500 + Math.random() * 3500),
      Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [still]);
  if (still) return null;
  return (
    <Animated.View
      style={{
        position: 'absolute', left: `${spot.x}%`, top: `${spot.y}%`, width: 70, height: 2, borderRadius: 2,
        backgroundColor: '#fff', shadowColor: '#fff', shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 },
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 1, 0.6, 0] }),
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, 150] }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, 80] }) },
          { rotate: '28deg' },
          { scaleX: t.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.2, 1, 0.5] }) },
        ],
      }}
    />
  );
}

/** A twinkling, gently drifting night sky with the odd shooting star behind a screen. Decorative: ignores touches and holds still with "reduce motion". */
export function StarField({ count = 42 }: { count?: number }) {
  const still = useReduceMotion();
  const stars = useMemo(() => makeStars(count), [count]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {stars.map((s, i) => <Twinkle key={i} star={s} still={still} />)}
      <ShootingStar still={still} />
    </View>
  );
}
