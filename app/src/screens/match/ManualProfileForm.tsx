import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/TextInput';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Calendar, Clock, MapPin, Check, ChevronLeft } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '../../components/Text';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { AIAvatar } from '../../components/AIAvatar';
import { BirthplacePickerModal } from '../astrology/onboarding/BirthplacePickerModal';
import { color, radius, spacing } from '../../theme/tokens';
import { BirthplaceOption } from '../../data/birthplaces';
import { CreateMatchProfileInput } from '../../services/matchingApi';
import { appLocale } from '../../utils/locale';

export type ManualFormGender = 'man' | 'woman' | 'non-binary';

export interface ManualProfileFormState {
  firstName: string;
  lastName: string;
  gender: ManualFormGender | null;
  relationshipToUser: string;
  birthDate: Date | null;
  timeKnown: boolean;
  birthTime: Date | null;
  place: BirthplaceOption | null;
}

export function emptyManualFormState(originFamily: boolean): ManualProfileFormState {
  return {
    firstName: '',
    lastName: '',
    gender: null,
    // Pre-set (not asked) whenever this flow was entered from the Family
    // tab's "+ Add Family Member", so the saved profile immediately shows
    // up under GET /matching/profiles/family (relationshipToUser !== 'other')
    // without an extra required question - still editable via the chips below.
    relationshipToUser: originFamily ? 'partner' : 'other',
    birthDate: null,
    timeKnown: true,
    birthTime: null,
    place: null,
  };
}

function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function toTimeString(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}:00`;
}
function formatDate(d: Date): string {
  return d.toLocaleDateString(appLocale(), { year: 'numeric', month: 'long', day: 'numeric' });
}
function formatTime(d: Date): string {
  return d.toLocaleTimeString(appLocale(), { hour: '2-digit', minute: '2-digit' });
}

export function manualFormToCreateInput(state: ManualProfileFormState): CreateMatchProfileInput {
  return {
    firstName: state.firstName.trim(),
    lastName: state.lastName.trim(),
    gender: state.gender ?? 'unspecified',
    birthDate: toDateString(state.birthDate!),
    birthTimeKnown: state.timeKnown,
    birthTime: state.timeKnown && state.birthTime ? toTimeString(state.birthTime) : null,
    birthPlace: state.place ? `${state.place.city}, ${state.place.country}` : null,
    latitude: state.place?.latitude ?? null,
    longitude: state.place?.longitude ?? null,
    timezone: state.place?.timezone ?? '',
    relationshipToUser: state.relationshipToUser || 'other',
  };
}

const RELATIONSHIP_CHOICES = ['partner', 'spouse', 'sibling', 'parent', 'child', 'friend'] as const;

/**
 * The 3-step "add second profile manually" wizard - shared by the Manually
 * tab and the Family tab's "+ Add Family Member" entry (same form, only
 * `originFamily` differs, which pre-sets relationshipToUser and shows the
 * relationship chips). Renders only the step CONTENT - the Modal,
 * KeyboardAvoidingView and ScrollView shell live in the parent
 * SelectProfileSheet so there is exactly one place in this flow that owns
 * keyboard handling.
 */
export function ManualProfileForm({
  step,
  state,
  onChange,
  originFamily,
  backToFamily,
  onBack,
  onNext,
  onPrevious,
  onEditDetails,
  onConfirm,
  submitting,
  submitError,
}: {
  step: 0 | 1 | 2;
  state: ManualProfileFormState;
  onChange: (next: ManualProfileFormState) => void;
  originFamily: boolean;
  /** Back goes to the Family tab (set when there is no Recents tab to go back to). Defaults to `originFamily`. */
  backToFamily?: boolean;
  /** Only shown on step 0 when this flow was entered from the Family tab - returns to the Family list. */
  onBack: () => void;
  onNext: () => void;
  onPrevious: () => void;
  onEditDetails: () => void;
  onConfirm: () => void;
  submitting: boolean;
  submitError: string | null;
}) {
  const { t } = useTranslation();
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showPlacePicker, setShowPlacePicker] = useState(false);

  const set = (patch: Partial<ManualProfileFormState>) => onChange({ ...state, ...patch });

  const handleDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (event.type !== 'dismissed' && selected) set({ birthDate: selected });
    if (Platform.OS === 'android') setShowDatePicker(false);
  };
  const handleTimeChange = (event: DateTimePickerEvent, selected?: Date) => {
    setShowTimePicker(Platform.OS === 'ios');
    if (event.type !== 'dismissed' && selected) set({ birthTime: selected });
    if (Platform.OS === 'android') setShowTimePicker(false);
  };

  if (step === 0) {
    return (
      <View>
        <Pressable onPress={onBack} style={styles.backLink} accessibilityRole="button">
          <ChevronLeft size={16} color={color.accent} />
          <Text variant="bodySm" tone="accent" style={{ marginLeft: 2 }}>
            {(backToFamily ?? originFamily) ? t('matching.manualForm.backToFamily') : t('matching.manualForm.backToRecents')}
          </Text>
        </Pressable>
        <Text variant="label" tone="muted">{t('matching.manualForm.firstName')}</Text>
        <TextInput
          value={state.firstName}
          onChangeText={(v) => set({ firstName: v })}
          placeholder={t('matching.manualForm.firstNamePlaceholder')}
          placeholderTextColor={color.textMuted}
          style={styles.input}
        />
        <Text variant="label" tone="muted" style={{ marginTop: spacing.md }}>{t('matching.manualForm.lastName')}</Text>
        <TextInput
          value={state.lastName}
          onChangeText={(v) => set({ lastName: v })}
          placeholder={t('matching.manualForm.lastNamePlaceholder')}
          placeholderTextColor={color.textMuted}
          style={styles.input}
        />

        <Text variant="label" tone="muted" style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>{t('matching.manualForm.gender')}</Text>
        <View style={styles.pillRow}>
          {(['man', 'woman', 'non-binary'] as ManualFormGender[]).map((g) => (
            <Pressable
              key={g}
              onPress={() => set({ gender: g })}
              style={[styles.pill, state.gender === g && styles.pillSelected]}
              accessibilityRole="radio"
              accessibilityState={{ selected: state.gender === g }}
            >
              <Text variant="caption" weight="semibold" tone={state.gender === g ? 'onPrimary' : 'secondary'}>
                {t(`matching.manualForm.gender${g === 'man' ? 'Male' : g === 'woman' ? 'Female' : 'NonBinary'}`)}
              </Text>
            </Pressable>
          ))}
        </View>

        {originFamily && (
          <>
            <Text variant="label" tone="muted" style={{ marginTop: spacing.md, marginBottom: spacing.sm }}>{t('matching.manualForm.relationship')}</Text>
            <View style={styles.pillRow}>
              {RELATIONSHIP_CHOICES.map((r) => (
                <Pressable
                  key={r}
                  onPress={() => set({ relationshipToUser: r })}
                  style={[styles.pillSm, state.relationshipToUser === r && styles.pillSelected]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: state.relationshipToUser === r }}
                >
                  <Text variant="caption" weight="semibold" tone={state.relationshipToUser === r ? 'onPrimary' : 'secondary'}>
                    {t(`matching.manualForm.relationship_${r}`)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <Button
          label={t('matching.manualForm.next')}
          fullWidth
          disabled={!state.firstName.trim() || !state.lastName.trim() || !state.gender}
          style={{ marginTop: spacing.lg }}
          onPress={onNext}
        />
      </View>
    );
  }

  if (step === 1) {
    return (
      <View>
        <Text variant="label" tone="muted">{t('matching.manualForm.dateOfBirth')}</Text>
        <Card onPress={() => setShowDatePicker(true)} style={styles.selectorCard}>
          <Calendar size={16} color={color.accent} strokeWidth={1.75} />
          <Text variant="bodySm" tone={state.birthDate ? 'primary' : 'muted'} style={{ marginLeft: spacing.sm }}>
            {state.birthDate ? formatDate(state.birthDate) : t('matching.manualForm.selectDate')}
          </Text>
        </Card>
        {showDatePicker && (
          <DateTimePicker
            value={state.birthDate ?? new Date(2000, 0, 1)}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            themeVariant="dark"
            maximumDate={new Date()}
            onChange={handleDateChange}
          />
        )}

        <Text variant="label" tone="muted" style={{ marginTop: spacing.md }}>{t('matching.manualForm.placeOfBirth')}</Text>
        <Card onPress={() => setShowPlacePicker(true)} style={styles.selectorCard}>
          <MapPin size={16} color={color.accent} strokeWidth={1.75} />
          <Text variant="bodySm" tone={state.place ? 'primary' : 'muted'} style={{ marginLeft: spacing.sm }} numberOfLines={1}>
            {state.place ? `${state.place.city}, ${state.place.country}` : t('matching.manualForm.selectPlace')}
          </Text>
        </Card>
        <BirthplacePickerModal
          visible={showPlacePicker}
          selected={state.place}
          onClose={() => setShowPlacePicker(false)}
          onSelect={(place) => { set({ place }); setShowPlacePicker(false); }}
        />

        <Text variant="label" tone="muted" style={{ marginTop: spacing.md }}>{t('matching.manualForm.timeOfBirth')}</Text>
        <Card
          onPress={() => state.timeKnown && setShowTimePicker(true)}
          style={[styles.selectorCard, !state.timeKnown && styles.selectorCardDisabled]}
        >
          <Clock size={16} color={state.timeKnown ? color.accent : color.textMuted} strokeWidth={1.75} />
          <Text variant="bodySm" tone={state.timeKnown && state.birthTime ? 'primary' : 'muted'} style={{ marginLeft: spacing.sm }}>
            {state.timeKnown ? (state.birthTime ? formatTime(state.birthTime) : t('matching.manualForm.selectTime')) : t('matching.manualForm.timeUnknownBadge')}
          </Text>
        </Card>
        {showTimePicker && state.timeKnown && (
          <DateTimePicker
            value={state.birthTime ?? new Date(2000, 0, 1, 12, 0)}
            mode="time"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            themeVariant="dark"
            onChange={handleTimeChange}
          />
        )}

        <Pressable
          onPress={() => set({ timeKnown: !state.timeKnown, birthTime: !state.timeKnown ? state.birthTime : null })}
          style={styles.checkboxRow}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !state.timeKnown }}
        >
          <View style={[styles.checkbox, !state.timeKnown && styles.checkboxChecked]}>
            {!state.timeKnown && <Check size={12} color={color.onPrimary} strokeWidth={3} />}
          </View>
          <Text variant="bodySm" tone="secondary" style={{ marginLeft: spacing.sm, flex: 1 }}>
            {t('matching.manualForm.dontKnowTime')}
          </Text>
        </Pressable>
        {!state.timeKnown && (
          <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>
            {t('matching.manualForm.dontKnowTimeNote')}
          </Text>
        )}

        <View style={styles.footerRow}>
          <Button label={t('matching.manualForm.previous')} variant="secondary" onPress={onPrevious} style={{ flex: 1 }} />
          <Button
            label={t('matching.manualForm.next')}
            disabled={!state.birthDate || !state.place || (state.timeKnown && !state.birthTime)}
            onPress={onNext}
            style={{ flex: 1 }}
          />
        </View>
      </View>
    );
  }

  // step === 2: confirmation
  const genderLabel = state.gender === 'man' ? t('matching.manualForm.genderMale') : state.gender === 'woman' ? t('matching.manualForm.genderFemale') : t('matching.manualForm.genderNonBinary');
  return (
    <View>
      <View style={{ alignItems: 'center', marginBottom: spacing.md }}>
        <AIAvatar name={`${state.firstName} ${state.lastName}`} gender={state.gender === 'man' ? 'man' : state.gender === 'woman' ? 'woman' : 'non-binary'} size={64} />
      </View>
      <Card style={{ marginBottom: spacing.md }}>
        <SummaryRow label={t('matching.manualForm.name')} value={`${state.firstName} ${state.lastName}`} />
        <SummaryRow label={t('matching.manualForm.gender')} value={genderLabel} />
        <SummaryRow label={t('matching.manualForm.dateOfBirth')} value={state.birthDate ? formatDate(state.birthDate) : '-'} />
        <SummaryRow label={t('matching.manualForm.timeOfBirth')} value={state.timeKnown && state.birthTime ? formatTime(state.birthTime) : t('matching.manualForm.timeUnknownBadge')} />
        <SummaryRow label={t('matching.manualForm.placeOfBirth')} value={state.place ? `${state.place.city}, ${state.place.country}` : '-'} last />
      </Card>

      {!state.timeKnown && (
        <Text variant="caption" tone="muted" style={{ marginBottom: spacing.md }}>
          {t('matching.manualForm.dontKnowTimeNote')}
        </Text>
      )}

      {submitError && <Text variant="caption" tone="danger" style={{ marginBottom: spacing.sm, textAlign: 'center' }}>{submitError}</Text>}

      <View style={styles.confirmFooter}>
        <Button label={t('matching.manualForm.editDetails')} variant="secondary" onPress={onEditDetails} style={{ flex: 1 }} />
        <Button label={t('matching.manualForm.previous')} variant="secondary" onPress={onPrevious} style={{ flex: 1 }} />
      </View>
      <Button
        label={t('matching.manualForm.selectName', { name: state.firstName || t('matching.manualForm.thisPerson') })}
        fullWidth
        loading={submitting}
        disabled={submitting}
        style={{ marginTop: spacing.sm }}
        onPress={onConfirm}
      />
    </View>
  );
}

function SummaryRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.summaryRow, !last && styles.summaryRowBorder]}>
      <Text variant="caption" tone="muted">{label}</Text>
      <Text variant="bodySm" weight="medium">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backLink: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  input: {
    color: color.textPrimary,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  pillSm: {
    paddingVertical: 8,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  pillSelected: {
    borderColor: color.accent,
    backgroundColor: color.primaryDeep,
  },
  selectorCard: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  selectorCardDisabled: { opacity: 0.5 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  checkbox: {
    width: 20, height: 20, borderRadius: 4,
    borderWidth: 2, borderColor: color.border,
    alignItems: 'center', justifyContent: 'center',
  },
  checkboxChecked: { borderColor: color.accent, backgroundColor: color.accent },
  footerRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  confirmFooter: { flexDirection: 'row', gap: spacing.sm },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm },
  summaryRowBorder: { borderBottomWidth: 1, borderBottomColor: color.border },
});
