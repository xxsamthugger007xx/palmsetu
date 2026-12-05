import { Floating } from '../../components/Floating';
import React, { useState } from 'react';
import { StyleSheet, View, Image, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Button } from '../../components/Button';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../components/PageContainer';
import { Text } from '../../components/Text';
import { GoogleSignInButton } from '../../components/GoogleSignInButton';
import { TurnstileWidget } from '../../components/TurnstileWidget';
import { color, spacing, gradient } from '../../theme/tokens';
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
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { signInWithGoogle } = useAuth();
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

  return (
    <PageContainer onRefresh={async () => {}}>
      <LinearGradient
        colors={gradient.hero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <Floating size={56}>
          <View style={styles.logoBadge}>
          <Image source={require('../../../assets/palm-setu-mark.png')} style={styles.logoImage} resizeMode="cover" />
        </View>
        </Floating>
        <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
          {t('welcomeAuth.title')}
        </Text>
        <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.xs, textAlign: 'center' }}>
          {t('welcomeAuth.subtitle')}
        </Text>
      </LinearGradient>

      <View style={{ marginTop: spacing.xl }}>
        <GoogleSignInButton
          busy={submitting}
          onIdToken={handleGoogleToken}
          onProblem={(kind) => setError(kind === 'not-configured' ? t('authGoogle.notConfigured') : t('authGoogle.failed'))}
        />
      </View>

      <Button
        label={t('authGoogle.useEmail')}
        variant="secondary"
        fullWidth
        style={{ marginTop: spacing.md }}
        onPress={() => navigation.navigate('Auth', { fromWelcome: true })}
      />

      <View style={styles.orRow}>
        <View style={styles.orLine} />
        <Text variant="caption" tone="muted" style={{ marginHorizontal: spacing.sm }}>{t('authGoogle.or')}</Text>
        <View style={styles.orLine} />
      </View>

      <Button label={t('ui.AuthScreen.continueAsGuest')} variant="secondary" fullWidth onPress={handleGuest} />

      {error && (
        <Text variant="bodySm" tone="danger" style={{ marginTop: spacing.md, textAlign: 'center' }}>
          {error}
        </Text>
      )}

      <View style={{ marginTop: spacing.md }}>
        <TurnstileWidget onToken={setTurnstileToken} />
      </View>

      <Text variant="caption" tone="muted" style={{ marginTop: spacing.lg, textAlign: 'center' }}>
        <Text variant="caption" tone="accent" onPress={() => Linking.openURL(`${LEGAL_BASE}/terms`)}>{t('ui.AuthScreen.termsOfService')}</Text>
        {'  ·  '}
        <Text variant="caption" tone="accent" onPress={() => Linking.openURL(`${LEGAL_BASE}/privacy`)}>{t('ui.AuthScreen.privacyPolicy')}</Text>
      </Text>
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  orRow: { flexDirection: 'row', alignItems: 'center', marginVertical: spacing.lg },
  orLine: { flex: 1, height: 1, backgroundColor: color.border },
  hero: {
    alignItems: 'center',
    borderRadius: 20,
    padding: spacing.xl,
    marginTop: spacing.lg,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: color.surfaceElevated,
    borderWidth: 1,
    borderColor: color.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logoImage: {
    width: 44,
    height: 44,
  },
});
