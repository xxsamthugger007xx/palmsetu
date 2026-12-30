import { Floating } from '../../components/Floating';
import React, { useState } from 'react';
import { StyleSheet, View, Image, Linking, useWindowDimensions } from 'react-native';
import { Mail } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FadeInUp } from '../../components/FadeInUp';
import { useNavigation } from '@react-navigation/native';
import { Button } from '../../components/Button';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/PageContainer';
import { Text } from '../../components/Text';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { AppleSignInButton } from '../../components/AppleSignInButton';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { color, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { useAuth } from '../../context/AuthContext';
import { useWelcomeAuth } from '../../context/WelcomeAuthContext';
import { asApiError } from '../../services/apiRequest';

// The server hosts the legal pages, so the links always match the backend this build talks to.
const LEGAL_BASE = (process.env.EXPO_PUBLIC_LEGAL_BASE_URL ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

/**
 * The first screen a new user sees: sign in (Google or email) or continue as a guest. Either choice dismisses it for
 * good (persisted by WelcomeAuthContext); a guest can still sign in later from Profile.
 */
export function WelcomeAuthScreen() {
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { signInWithGoogle, signInWithApple } = useAuth();
  const { completeWelcomeAuth } = useWelcomeAuth();
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGuest = () => {
    completeWelcomeAuth();
  };

  const handleGoogleToken = async (idToken: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle(idToken, turnstileToken ?? undefined);
      await completeWelcomeAuth();
    } catch (__err) {
      const err = asApiError(__err);
      if (err.code === 'GOOGLE_NOT_CONFIGURED') setError(t('authGoogle.notConfigured'));
      else if (err.code === 'RATE_LIMITED') setError(t('ui.AuthScreen.tooManyAttemptsPleaseWait'));
      else if (err.code === 'TURNSTILE_FAILED') setError(t('ui.AuthScreen.verificationFailedPleaseTryAgain'));
      else if (err.code === 'GOOGLE_FAILED') setError(t('authGoogle.failed'));
      else setError(err.isNetworkError ? err.message : (err.message ?? t('authGoogle.failed')));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAppleToken = async (idToken: string) => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithApple(idToken, turnstileToken ?? undefined);
      await completeWelcomeAuth();
    } catch (__err) {
      const err = asApiError(__err);
      if (err.code === 'RATE_LIMITED') setError(t('ui.AuthScreen.tooManyAttemptsPleaseWait'));
      else if (err.code === 'TURNSTILE_FAILED') setError(t('ui.AuthScreen.verificationFailedPleaseTryAgain'));
      else setError(err.isNetworkError ? err.message : (err.message ?? t('authGoogle.failed')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer stars>
      <View style={[styles.page, { minHeight: height - insets.top - insets.bottom - 150 }]}>
        <FadeInUp>
          <View style={styles.brand}>
            <Floating size={132}>
              <View style={styles.logoRing}>
                <Image source={require('../../../assets/icon.png')} style={styles.logoImage} accessibilityIgnoresInvertColors accessibilityLabel="Palm Setu" />
              </View>
            </Floating>
            <Text variant="display" weight="semibold" style={styles.title}>{t('welcomeAuth.title')}</Text>
            <Text variant="body" tone="secondary" style={styles.subtitle}>{t('welcomeAuth.subtitle')}</Text>
          </View>
        </FadeInUp>

        <FadeInUp delay={150}>
          <View style={styles.actions}>
            <GoogleSignInButton
              busy={submitting}
              onIdToken={handleGoogleToken}
              onProblem={(kind) => setError(kind === 'not-configured' ? t('authGoogle.notConfigured') : t('authGoogle.failed'))}
            />
            <View style={{ marginTop: spacing.md }}>
              <AppleSignInButton
                onIdToken={handleAppleToken}
                onProblem={(kind) => setError(kind === 'not-configured' ? t('authGoogle.notConfigured') : t('authGoogle.failed'))}
              />
            </View>
            <Button
              label={t('authGoogle.useEmail')}
              variant="secondary"
              icon={Mail}
              fullWidth
              style={{ marginTop: spacing.md }}
              onPress={() => navigation.navigate('Auth', { fromWelcome: true })}
            />

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text variant="caption" tone="muted" style={{ marginHorizontal: spacing.md }}>{t('authGoogle.or')}</Text>
              <View style={styles.orLine} />
            </View>

            <Button label={t('ui.AuthScreen.continueAsGuest')} variant="ghost" fullWidth onPress={handleGuest} />

            {error && (
              <Text variant="bodySm" tone="danger" style={{ marginTop: spacing.md, textAlign: 'center' }}>{error}</Text>
            )}
            <View style={{ marginTop: spacing.md }}>
              <TurnstileWidget onToken={setTurnstileToken} />
            </View>
          </View>
        </FadeInUp>

        <Text variant="caption" tone="muted" style={styles.legal}>
          <Text variant="caption" tone="accent" onPress={() => Linking.openURL(`${LEGAL_BASE}/terms`)}>{t('ui.AuthScreen.termsOfService')}</Text>
          {'   ·   '}
          <Text variant="caption" tone="accent" onPress={() => Linking.openURL(`${LEGAL_BASE}/privacy`)}>{t('ui.AuthScreen.privacyPolicy')}</Text>
        </Text>
      </View>
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  page: { justifyContent: 'space-between', paddingTop: spacing.xxl },
  brand: { alignItems: 'center', paddingTop: spacing.lg },
  logoRing: {
    width: 112, height: 112, borderRadius: 56, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#430293', borderWidth: 2, borderColor: color.accentBorder,
  },
  logoImage: { width: 102, height: 102 },
  title: { marginTop: spacing.xl, textAlign: 'center' },
  subtitle: { marginTop: spacing.sm, textAlign: 'center', paddingHorizontal: spacing.md, maxWidth: 360 },
  actions: { marginTop: spacing.xl, width: '100%', maxWidth: 420, alignSelf: 'center' },
  orRow: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.md },
  orLine: { flex: 1, height: 1, backgroundColor: color.border },
  legal: { textAlign: 'center', marginTop: spacing.xl, marginBottom: spacing.sm },
});
