import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Modal, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from './Text';
import { Floating } from './Floating';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { color, spacing } from '../theme/tokens';

/** Full-screen "Signing you out…" moment: fades in over the app, the logo drifts, then fades away once the Welcome screen is underneath. */
export function SignOutOverlay({ visible }: { visible: boolean }) {
  const { t } = useTranslation();
  const still = useReduceMotion();
  const [shown, setShown] = useState(visible);
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (visible) setShown(true);
    Animated.timing(fade, { toValue: visible ? 1 : 0, duration: still ? 0 : visible ? 260 : 380, easing: Easing.out(Easing.quad), useNativeDriver: true })
      .start(({ finished }) => { if (finished && !visible) setShown(false); });
  }, [visible, fade, still]);

  if (!shown) return null;
  return (
    <Modal transparent animationType="none" visible statusBarTranslucent>
      <Animated.View style={[styles.fill, { opacity: fade }]}>
        <Floating size={120}>
          <Image source={require('../../assets/icon.png')} style={styles.logo} accessibilityIgnoresInvertColors />
        </Floating>
        <View style={styles.row}>
          <ActivityIndicator color={color.accent} />
          <Text variant="body" tone="secondary" style={{ marginLeft: spacing.sm }}>{t('profile.signingOut')}</Text>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 104, height: 104, borderRadius: 52 },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xl },
});
