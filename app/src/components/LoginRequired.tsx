import { Floating } from './Floating';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { PageContainer } from './PageContainer';
import { Card } from './Card';
import { Text } from './Text';
import { Button, IconButton } from './Button';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { color, radius, spacing } from '../theme/tokens';

/** "Log in to continue" with the two ways in. */
export function LoginPromptCard() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <Card elevated style={styles.card}>
      <Floating size={52} style={{ marginBottom: spacing.md }}>
        <View style={styles.badge}>
        <Lock size={22} color={color.accent} strokeWidth={1.75} />
      </View>
      </Floating>
      <Text variant="title" weight="semibold" style={styles.center}>{t('loginRequired.title')}</Text>
      <Text variant="bodySm" tone="secondary" style={[styles.center, { marginTop: spacing.xs }]}>{t('loginRequired.subtitle')}</Text>
      <Button label={t('loginRequired.cta')} fullWidth style={{ marginTop: spacing.lg }} onPress={() => navigation.navigate('Auth', { mode: 'signup' })} />
      <Button label={t('ui.AuthScreen.logIn')} variant="secondary" fullWidth style={{ marginTop: spacing.sm }} onPress={() => navigation.navigate('Auth', { mode: 'login' })} />
    </Card>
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
});
