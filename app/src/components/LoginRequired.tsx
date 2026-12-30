import { Floating } from './Floating';
import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Lock, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './PageContainer';
import { Card } from './Card';
import { Text } from './Text';
import { Button, IconButton } from './Button';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { color, radius, spacing } from '../theme/tokens';

/** "Log in to continue" with the two ways in. `onBeforeNavigate` lets a host
 * (e.g. the bottom sheet below) dismiss itself right before handing off to
 * the Auth screen, instead of leaving itself open underneath it. */
export function LoginPromptCard({ onBeforeNavigate }: { onBeforeNavigate?: () => void } = {}) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const go = (mode: 'signup' | 'login') => {
    onBeforeNavigate?.();
    navigation.navigate('Auth', { mode });
  };
  return (
    <Card elevated style={styles.card}>
      <Floating size={52} style={{ marginBottom: spacing.md }}>
        <View style={styles.badge}>
        <Lock size={22} color={color.accent} strokeWidth={1.75} />
      </View>
      </Floating>
      <Text variant="title" weight="semibold" style={styles.center}>{t('loginRequired.title')}</Text>
      <Text variant="bodySm" tone="secondary" style={[styles.center, { marginTop: spacing.xs }]}>{t('loginRequired.subtitle')}</Text>
      <Button label={t('loginRequired.cta')} fullWidth style={{ marginTop: spacing.lg }} onPress={() => go('signup')} />
      <Button label={t('ui.AuthScreen.logIn')} variant="secondary" fullWidth style={{ marginTop: spacing.sm }} onPress={() => go('login')} />
    </Card>
  );
}

/**
 * The in-context "log in to continue" prompt: a bottom sheet over whatever
 * screen the guest was already on, used at the point they try an action
 * that actually needs an account (see RootNavigator, which wires this to
 * apiRequest.ts's ACCOUNT_REQUIRED handler) rather than blocking the whole
 * screen from ever rendering. The backdrop and the X both just dismiss it -
 * browsing stays allowed either way.
 */
export function LoginRequiredSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('a11y.close')} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.grabber} />
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.closeButton}>
            <X size={18} color={color.textSecondary} />
          </Pressable>
          <LoginPromptCard onBeforeNavigate={onClose} />
        </View>
      </View>
    </Modal>
  );
}

function LoginRequiredScreen({ canGoBack }: { canGoBack: boolean }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <PageContainer>
      {canGoBack && (
        <View style={{ alignSelf: 'flex-start' }}>
          <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />
        </View>
      )}
      <View style={{ marginTop: spacing.xxl }}>
        <LoginPromptCard />
      </View>
    </PageContainer>
  );
}

/** What a guest may open: setup, settings, sign-in and browsing. Everything else is a service and needs a login. */
const GUEST_ROUTES = new Set([
  'WelcomeAuth', 'Auth', 'LanguageSelect', 'OnboardingIntro', 'Onboarding', 'AstrologyOnboarding', 'MainTabs',
  'Home', 'Discover', 'Profile', // tabs
  'Language', 'EditProfile', 'AstrologyProfileSetup', 'AccountManagement', 'Appearance', 'Help', 'NotificationSettings',
  'AdminEntry', 'AdminOverview', 'AdminUsers', 'AdminUserDetail', 'AdminFeatures', 'AdminSystem',
]);

/** Wraps a navigator screen: guests see the login prompt instead of a service (so it never even loads). */
export function LoginGate({ route, tab, children }: { route: string; tab?: boolean; children: React.ReactNode }) {
  const { isGuest } = useAuth();
  if (!isGuest || GUEST_ROUTES.has(route)) return <>{children}</>;
  return <LoginRequiredScreen canGoBack={!tab} />;
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', padding: spacing.xl },
  badge: {
    width: 52, height: 52, borderRadius: radius.pill,
    backgroundColor: color.accentMuted, borderWidth: 1, borderColor: color.accentBorder,
    alignItems: 'center', justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheet: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderColor: color.border,
  },
  grabber: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: color.border,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  closeButton: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.lg,
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.surfaceHover,
    zIndex: 1,
  },
});
