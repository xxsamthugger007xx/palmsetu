import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { radius } from '../theme/tokens';
import { useFeatureFlags } from '../context/FeatureFlagsContext';

interface Props {
  /** Called with the Apple identity token once the person has authenticated. */
  onIdToken: (idToken: string) => void;
  /** Called when Apple sign-in isn't available on this device, or the person cancelled/failed. */
  onProblem: (kind: 'not-configured' | 'failed') => void;
}

/** "Sign in with Apple" - required alongside Google sign-in by App Store guideline 4.8. iOS only; renders nothing
 * elsewhere, when the feature flag is off, or when the device doesn't support it (old iOS, no Apple ID configured). */
export function AppleSignInButton({ onIdToken, onProblem }: Props) {
  const { isEnabled } = useFeatureFlags();
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAvailable).catch(() => setAvailable(false));
  }, []);

  if (Platform.OS !== 'ios' || !isEnabled('appleSignIn') || !available) return null;

  const onPress = async () => {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (credential.identityToken) onIdToken(credential.identityToken);
      else onProblem('failed');
    } catch (err: any) {
      if (err?.code === 'ERR_REQUEST_CANCELED') return; // person dismissed the sheet, nothing to report
      onProblem('failed');
    }
  };

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
      cornerRadius={radius.md}
      style={styles.button}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  button: { width: '100%', height: 48 },
});
