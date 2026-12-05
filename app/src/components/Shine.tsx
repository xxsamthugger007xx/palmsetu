import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useReduceMotion } from '../hooks/useReduceMotion';

/** A soft light that glides across its parent every few seconds. Put it inside a view with `overflow: 'hidden'`. */
export function Shine() {
  const still = useReduceMotion();
  const [width, setWidth] = useState(0);
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still || !width) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(3200),
      Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [still, width, v]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {!still && width > 0 && (
        <Animated.View
          style={{
            position: 'absolute', top: -12, bottom: -12, width: 56,
            opacity: v.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 1, 1, 0] }),
            transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-80, width + 40] }) }, { rotate: '16deg' }],
          }}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.26)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
    </View>
  );
}
