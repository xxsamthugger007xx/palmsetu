import { devWarn } from '../../utils/log';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/TextInput';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronLeft } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { PageContainer } from '../../components/PageContainer';
import { Text } from '../../components/Text';
import { Button, IconButton } from '../../components/Button';
import { color, radius, spacing } from '../../theme/tokens';
import { FocusPicker } from '../../components/FocusPicker';
import { useWelcomeAuth } from '../../context/WelcomeAuthContext';
import { FocusArea, Gender, useUserProfile } from '../../context/UserProfileContext';

export function OnboardingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { setProfile } = useUserProfile();
  // Nothing to go back to on this screen, so back (and the link below) return to the Google / email sign-in choice.
  const { resetWelcomeAuth } = useWelcomeAuth();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const [focus, setFocus] = useState<FocusArea[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const genderOptions: { id: Gender; label: string }[] = [
    { id: 'woman', label: t('onboarding.genderWoman') },
    { id: 'man', label: t('onboarding.genderMan') },
    { id: 'non-binary', label: t('onboarding.genderNonBinary') },
    { id: 'prefer-not-to-say', label: t('onboarding.genderPreferNotToSay') },
  ];

  const canContinue = name.trim().length > 0 && gender !== null;

  const handleContinue = async () => {
    if (!canContinue || !gender) return;
    setSubmitting(true);
    try {
      // setProfile updates local state optimistically before the backend
      // call resolves, so the app navigates past onboarding immediately -
      // this screen will already be unmounted by the time a slow/failed
      // backend save settles. If the save genuinely fails (offline, server
      // unreachable), the name/gender the user entered is not lost: it's
      // already cached in AsyncStorage and will be retried the next time
      // the identity is saved (e.g. from the edit-profile screen).
      await setProfile({ name: name.trim(), gender, focus });
    } catch (err) {
      devWarn('[onboarding] identity save to backend failed (will retry on next save):', err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageContainer>
      <IconButton icon={ChevronLeft} onPress={() => { resetWelcomeAuth(); }} />
      <Text variant="display" weight="semibold" style={{ marginTop: spacing.lg, textAlign: 'center' }}>
        {t('onboarding.title')}
      </Text>
      <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.xs, marginBottom: spacing.xl, textAlign: 'center' }}>
        {t('onboarding.subtitle')}
      </Text>

      <Text variant="label" tone="muted" style={{ marginBottom: spacing.sm }}>{t('onboarding.nameLabel')}</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t('onboarding.namePlaceholder')} accessibilityLabel={t('onboarding.namePlaceholder')}
        placeholderTextColor={color.textMuted}
        style={styles.input}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
      />

      <Text variant="label" tone="muted" style={{ marginTop: spacing.lg, marginBottom: spacing.sm }}>
        {t('onboarding.genderLabel')}
      </Text>
      <View style={styles.genderGrid}>
        {genderOptions.map((opt) => {
          const selected = gender === opt.id;
          return (
            <Button
              key={opt.id}
              label={opt.label}
              variant={selected ? 'primary' : 'secondary'}
              size="sm"
              onPress={() => setGender(opt.id)}
              style={styles.genderButton}
            />
          );
        })}
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <FocusPicker value={focus} onChange={setFocus} />
      </View>

      <Button
        label={t('onboarding.continueButton')}
        icon={ArrowRight}
        fullWidth
        disabled={!canContinue}
        loading={submitting}
        style={{ marginTop: spacing.xl }}
        onPress={handleContinue}
      />

      <Text variant="caption" tone="muted" style={{ marginTop: spacing.md, textAlign: 'center' }}>
        {t('onboarding.footer')}
      </Text>

      <Button variant="ghost" label={t('profile.signInCreateAccount')} fullWidth style={{ marginTop: spacing.md }} onPress={() => { resetWelcomeAuth(); }} />
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    color: color.textPrimary,
    fontSize: 16,
  },
  genderGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  genderButton: {
    flexGrow: 1,
  },
});
