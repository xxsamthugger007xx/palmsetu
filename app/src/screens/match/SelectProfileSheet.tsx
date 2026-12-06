import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, UserPlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { AIAvatar } from '../../components/AIAvatar';
import { color, radius, spacing } from '../../theme/tokens';
import { asApiError } from '../../services/apiRequest';
import { matchingApi, MatchProfile } from '../../services/matchingApi';
import { appLocale } from '../../utils/locale';
import {
  ManualProfileForm, ManualProfileFormState, emptyManualFormState, manualFormToCreateInput,
} from './ManualProfileForm';

type Tab = 'recents' | 'manually' | 'family';

function toAvatarGender(g: MatchProfile['gender']): 'man' | 'woman' | 'non-binary' | 'prefer-not-to-say' {
  return g === 'unspecified' ? 'prefer-not-to-say' : g;
}

function formatProfileDate(p: MatchProfile): string {
  const d = new Date(`${p.birthDate}T00:00:00`);
  return d.toLocaleDateString(appLocale(), { year: 'numeric', month: 'short', day: 'numeric' });
}

function ProfileListCard({ profile, onPress }: { profile: MatchProfile; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Card onPress={onPress} style={styles.listCard}>
      <AIAvatar name={`${profile.firstName} ${profile.lastName}`} gender={toAvatarGender(profile.gender)} size={44} />
      <View style={{ flex: 1, marginLeft: spacing.sm }}>
        <Text variant="bodySm" weight="semibold">{profile.firstName} {profile.lastName}</Text>
        <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>
          {formatProfileDate(profile)}
          {profile.birthTimeKnown && profile.birthTime ? ` · ${profile.birthTime.slice(0, 5)}` : ` · ${t('matching.selectProfile.timeUnknown')}`}
        </Text>
        {profile.birthPlace && <Text variant="caption" tone="muted">{profile.birthPlace}</Text>}
      </View>
    </Card>
  );
}

/**
 * The "choose the second person" bottom sheet - 3 tabs (Recents / Manually
 * / Family). Modal + KeyboardAvoidingView + ScrollView, same shell as
 * BuyQuestionsSheet.tsx (the app's established fix for keyboard-overlap
 * bugs on bottom sheets) - owned once here rather than duplicated per tab,
 * so the manual form's text inputs are never hidden behind the keyboard.
 */
export function SelectProfileSheet({
  visible,
  onClose,
  onSelect,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (profile: MatchProfile) => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('recents');
  const [originFamily, setOriginFamily] = useState(false);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [form, setForm] = useState<ManualProfileFormState>(emptyManualFormState(false));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [recents, setRecents] = useState<MatchProfile[] | null>(null);
  const [family, setFamily] = useState<MatchProfile[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  // Reset all wizard/tab state and (re)fetch the two lists every time the
  // sheet opens. This project's react-hooks/set-state-in-effect rule
  // flags the direct setState calls below, and flags the React-docs
  // "adjust state during render via a ref" alternative even harder (this
  // project's stricter React-Compiler ruleset disallows touching a ref
  // during render at all) - same tradeoff already accepted in ~30 other
  // places in this codebase (e.g. every other *Sheet.tsx opened via a
  // `visible` prop), so this follows that existing precedent rather than
  // inventing a new pattern just for this file.
  useEffect(() => {
    if (!visible) return;
    setTab('recents');
    setOriginFamily(false);
    setStep(0);
    setForm(emptyManualFormState(false));
    setSubmitError(null);
    setListError(null);
    setRecents(null);
    setFamily(null);
    Promise.all([matchingApi.getRecentProfiles(), matchingApi.getFamilyProfiles()])
      .then(([r, f]) => {
        setRecents(r.items);
        setFamily(f.items);
        // First time matching: there is no history to show, so open straight on adding a person.
        if (r.items.length === 0) setTab('manually');
      })
      .catch(() => setListError(t('matching.selectProfile.couldNotLoadProfiles')));
  }, [visible, t]);

  // No "Recents" tab until there is something in it (a first-time user has no past matches).
  const hasRecents = (recents?.length ?? 0) > 0;

  const startManual = (fromFamily: boolean) => {
    setOriginFamily(fromFamily);
    setStep(0);
    setForm(emptyManualFormState(fromFamily));
    setSubmitError(null);
    setTab('manually');
  };

  const handleConfirmManual = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await matchingApi.createProfile(manualFormToCreateInput(form));
      onSelect(res.profile);
    } catch (__err) {
      const err = asApiError(__err);
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('a11y.close')} />
        <View style={[styles.sheet, { maxHeight: '90%', paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.grabber} />
          <View style={styles.headerRow}>
            <Text variant="title" weight="semibold">{t('matching.selectProfile.title')}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.closeButton}>
              <X size={18} color={color.textSecondary} />
            </Pressable>
          </View>

          {tab !== 'manually' && (
            <View style={styles.tabRow}>
              {(['recents', 'manually', 'family'] as Tab[]).filter((tb) => tb !== 'recents' || hasRecents).map((tb) => (
                <Pressable
                  key={tb}
                  onPress={() => (tb === 'manually' ? startManual(false) : setTab(tb))}
                  style={[styles.tabButton, tab === tb && styles.tabButtonActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === tb }}
                >
                  <Text variant="caption" weight="semibold" tone={tab === tb ? 'onPrimary' : 'secondary'}>
                    {t(`matching.selectProfile.tab_${tb}`)}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ marginTop: spacing.md }}>
            {tab === 'recents' && (
              <View>
                {recents === null && !listError && <ActivityIndicator color={color.accent} style={{ marginTop: spacing.lg }} />}
                {listError && <Text variant="bodySm" tone="danger" style={{ textAlign: 'center', marginTop: spacing.lg }}>{listError}</Text>}
                {recents?.map((p) => <ProfileListCard key={p.id} profile={p} onPress={() => onSelect(p)} />)}
              </View>
            )}

            {tab === 'family' && (
              <View>
                <Pressable onPress={() => startManual(true)} style={styles.addFamilyLink} accessibilityRole="button">
                  <UserPlus size={16} color={color.accent} strokeWidth={1.75} />
                  <Text variant="bodySm" weight="semibold" tone="accent" style={{ marginLeft: spacing.sm }}>
                    {t('matching.selectProfile.addFamilyMember')}
                  </Text>
                </Pressable>
                {family === null && !listError && <ActivityIndicator color={color.accent} style={{ marginTop: spacing.lg }} />}
                {family?.length === 0 && (
                  <Text variant="bodySm" tone="muted" style={{ textAlign: 'center', marginTop: spacing.lg }}>
                    {t('matching.selectProfile.noFamily')}
                  </Text>
                )}
                {family?.map((p) => <ProfileListCard key={p.id} profile={p} onPress={() => onSelect(p)} />)}
              </View>
            )}

            {tab === 'manually' && (
              <ManualProfileForm
                step={step}
                state={form}
                onChange={setForm}
                originFamily={originFamily}
                backToFamily={originFamily || !hasRecents}
                onBack={() => setTab(originFamily || !hasRecents ? 'family' : 'recents')}
                onNext={() => setStep((s) => (s === 0 ? 1 : 2))}
                onPrevious={() => setStep((s) => (s === 2 ? 1 : 0))}
                onEditDetails={() => setStep(0)}
                onConfirm={handleConfirmManual}
                submitting={submitting}
                submitError={submitError}
              />
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: color.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderColor: color.border,
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: color.border, alignSelf: 'center', marginBottom: spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeButton: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: color.surfaceHover },
  tabRow: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.md, backgroundColor: color.surface, borderRadius: radius.pill, padding: 3 },
  tabButton: { flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: 'center' },
  tabButtonActive: { backgroundColor: color.primaryDeep },
  listCard: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  addFamilyLink: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md, paddingVertical: spacing.xs },
});
