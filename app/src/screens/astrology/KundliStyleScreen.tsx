import React, { useCallback, useState } from 'react';
import { FlatList, Modal, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/TextInput';
import { useFocusEffect, useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Diamond, Grid3x3, CircleDot, Crown, MapPin, Search, X, Check, UserCog, ChevronLeft } from 'lucide-react-native';
import { PageContainer } from '../../components/PageContainer';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { Button, IconButton } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { color, radius, spacing } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { kundliApi } from '../../services/kundliApi';
import { astrologyApi } from '../../services/astrologyApi';
import { KundliChartStyle, KundliLimits } from '../../types/kundli';
import { BIRTHPLACES, BirthplaceOption } from '../../data/birthplaces';
import { useTranslation } from 'react-i18next';

import { asApiError } from '../../services/apiRequest';
import { ListSkeleton } from '../../components/ListSkeleton';
type Nav = NativeStackNavigationProp<RootStackParamList>;
type RouteT = RouteProp<RootStackParamList, 'KundliStyle'>;

const STYLES: { key: KundliChartStyle; title: string; description: string; icon: typeof Diamond }[] = [
  { key: 'northIndia', title: 'North India', description: 'Diamond chart: fixed house wedges from your ascendant', icon: Diamond },
  { key: 'southIndia', title: 'South India', description: 'Box chart: fixed 4x4 grid, signs in fixed positions', icon: Grid3x3 },
  { key: 'western', title: 'Western', description: 'Circular wheel chart with sidereal planet placements', icon: CircleDot },
];

export function KundliStyleScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Nav>();
  const route = useRoute<RouteT>();
  const { subject } = route.params;

  const [limits, setLimits] = useState<KundliLimits | null>(null);
  const [profileReady, setProfileReady] = useState<'loading' | 'incomplete' | 'ready' | null>(
    subject === 'self' ? 'loading' : 'ready',
  );
  const [selected, setSelected] = useState<KundliChartStyle>('northIndia');
  const [subjectName, setSubjectName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthplace, setBirthplace] = useState<BirthplaceOption | null>(null);
  const [showPlacePicker, setShowPlacePicker] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredPlaces = React.useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    if (!q) return BIRTHPLACES;
    return BIRTHPLACES.filter((p) => p.city.toLowerCase().includes(q) || p.country.toLowerCase().includes(q));
  }, [placeQuery]);

  useFocusEffect(useCallback(() => {
    kundliApi.getLimits().then(setLimits).catch(() => setLimits(null));
    if (subject === 'self') {
      setProfileReady('loading');
      astrologyApi.getProfile()
        .then((p) => {
          const complete = Boolean(p.birthDate && p.birthTime && p.birthLatitude != null && p.birthLongitude != null);
          setProfileReady(complete ? 'ready' : 'incomplete');
        })
        .catch(() => setProfileReady('incomplete'));
    }
  }, [subject]));

  const gated = subject === 'other'
    ? limits && !limits.canGenerateOther
    : limits && !limits.canGenerateSelf;

  const costBadge = (key: KundliChartStyle) => {
    if (!limits) return null;
    if (subject === 'other') return limits.canGenerateOther ? 'Premium' : 'Premium';
    return limits.canGenerateSelf ? 'Free' : 'Premium';
  };

  const canSubmit = subject === 'self' || Boolean(subjectName && birthDate && birthTime && birthplace);

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const chart = await kundliApi.create({
        style: selected,
        subject,
        ...(subject === 'other' && birthplace
          ? { subjectName, birthDate, birthTime, latitude: birthplace.latitude, longitude: birthplace.longitude, timezone: birthplace.timezone }
          : {}),
      });
      navigation.navigate('KundliResult', { chartId: chart.id });
    } catch (__err) {
      const err = asApiError(__err);
      if (err.code === 'LIMIT_REACHED' || err.code === 'PREMIUM_REQUIRED') {
        navigation.navigate('Paywall');
      } else {
        setError(err.message ?? t('ui.KundliStyleScreen.couldNotGenerateYourChart'));
      }
    } finally {
      setGenerating(false);
    }
  };

  if (profileReady === 'loading') {
    return (
      <PageContainer>
        <View style={styles.header}>
          {navigation.canGoBack() && <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />}
        </View>
        <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm }}>{t('ui.KundliStyleScreen.styleChart')}</Text>
        <ListSkeleton rows={3} />
      </PageContainer>
    );
  }

  if (profileReady === 'incomplete') {
    return (
      <PageContainer>
        <View style={styles.header}>
          {navigation.canGoBack() && <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />}
        </View>
        <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>{t('ui.KundliStyleScreen.styleChart')}</Text>
        <EmptyState
          icon={UserCog}
          title={t('ui.KundliStyleScreen.completeYourBirthDetails')}
          description={t('ui.KundliStyleScreen.yourNameBirthDateAnd')}
          actionLabel={t('ui.KundliStyleScreen.addBirthDetails')}
          onAction={() => navigation.navigate('AstrologyProfileSetup')}
        />
      </PageContainer>
    );
  }

  if (gated) {
    return (
      <PageContainer>
        <View style={styles.header}>
          {navigation.canGoBack() && <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />}
        </View>
        <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm, marginBottom: spacing.lg }}>{t('ui.KundliStyleScreen.styleChart')}</Text>
        <EmptyState
          icon={Crown}
          title={subject === 'other' ? "Other person's astrology is premium" : 'Free kundli generation used'}
          description={subject === 'other'
            ? 'Generating another person\'s chart requires Premium.'
            : 'Your free kundli generation has been used. Upgrade for additional charts.'}
          actionLabel={t('ui.KundliStyleScreen.upgrade')}
          onAction={() => navigation.navigate('Paywall')}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer onRefresh={async () => {}}>
      <View style={styles.header}>
        {navigation.canGoBack() && <IconButton icon={ChevronLeft} onPress={() => navigation.goBack()} />}
      </View>
      <Text variant="display" weight="semibold" style={{ marginTop: spacing.sm }}>{t('ui.KundliStyleScreen.styleChart')}</Text>
      <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.xs, marginBottom: spacing.lg }}>
        {t('ui.KundliStyleScreen.chooseAChartStyleAnd')}
      </Text>

      {STYLES.map(({ key, title, description, icon: Icon }) => {
        const active = selected === key;
        return (
          <Card
            key={key}
            onPress={() => setSelected(key)}
            style={[styles.styleCard, active && styles.styleCardActive] as any}
          >
            <View style={styles.row}>
              <View style={[styles.iconWrap, active && { borderColor: color.accentBorder, backgroundColor: color.accentMuted }]}>
                <Icon size={18} color={active ? color.accent : color.textMuted} strokeWidth={1.75} />
              </View>
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text variant="bodySm" weight="semibold">{title}</Text>
                <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>{description}</Text>
              </View>
              <View style={styles.badge}>
                <Text variant="caption" tone={costBadge(key) === 'Free' ? 'success' : 'warning'}>{costBadge(key)}</Text>
              </View>
            </View>
          </Card>
        );
      })}

      {subject === 'other' && (
        <View style={{ marginTop: spacing.lg }}>
          <Text variant="label" tone="muted">{t('ui.KundliStyleScreen.theirDetails')}</Text>
          <TextInput value={subjectName} onChangeText={setSubjectName} placeholder={t('ui.KundliStyleScreen.name')} accessibilityLabel={t('ui.KundliStyleScreen.name')} placeholderTextColor={color.textMuted} style={styles.input} />
          <TextInput value={birthDate} onChangeText={setBirthDate} placeholder={t('ui.KundliStyleScreen.birthDateYyyyMmDd')} accessibilityLabel={t('ui.KundliStyleScreen.birthDateYyyyMmDd')} placeholderTextColor={color.textMuted} style={styles.input} />
          <TextInput value={birthTime} onChangeText={setBirthTime} placeholder={t('ui.KundliStyleScreen.birthTimeHhMm24h')} accessibilityLabel={t('ui.KundliStyleScreen.birthTimeHhMm24h')} placeholderTextColor={color.textMuted} style={styles.input} />
          <Card onPress={() => setShowPlacePicker(true)} style={[styles.input, styles.placeSelector] as any}>
            <MapPin size={16} color={color.accent} strokeWidth={1.75} />
            <Text variant="bodySm" tone={birthplace ? 'primary' : 'muted'} style={{ marginLeft: spacing.sm }}>
              {birthplace ? `${birthplace.city}, ${birthplace.country}` : 'Select birthplace'}
            </Text>
          </Card>
        </View>
      )}

      {error && <Text variant="caption" tone="danger" style={{ marginTop: spacing.sm }}>{error}</Text>}

      <Button
        label={t('ui.KundliStyleScreen.generate')}
        onPress={handleGenerate}
        loading={generating}
        disabled={!canSubmit || generating}
        fullWidth
        style={{ marginTop: spacing.lg }}
      />

      <Modal visible={showPlacePicker} animationType="slide" onRequestClose={() => setShowPlacePicker(false)}>
        <PageContainer scroll={false}>
          <View style={styles.modalHeader}>
            <Text variant="bodySm" weight="semibold">{t('ui.KundliStyleScreen.selectBirthplace')}</Text>
            <IconButton icon={X} onPress={() => setShowPlacePicker(false)} />
          </View>

          <View style={styles.searchRow}>
            <Search size={16} color={color.textMuted} strokeWidth={1.75} />
            <TextInput
              value={placeQuery}
              onChangeText={setPlaceQuery}
              placeholder={t('ui.KundliStyleScreen.searchCityOrCountry')} accessibilityLabel={t('ui.KundliStyleScreen.searchCityOrCountry')}
              placeholderTextColor={color.textMuted}
              style={styles.searchInput}
              autoFocus
            />
          </View>

          <FlatList
            data={filteredPlaces}
            keyExtractor={(p) => `${p.city}-${p.country}`}
            contentContainerStyle={{ paddingBottom: spacing.xl }}
            renderItem={({ item }) => {
              const selectedPlace = birthplace?.city === item.city && birthplace?.country === item.country;
              return (
                <Card
                  onPress={() => {
                    setBirthplace(item);
                    setShowPlacePicker(false);
                    setPlaceQuery('');
                  }}
                  style={styles.placeRow}
                  padded={false}
                >
                  <View style={styles.placeRowInner}>
                    <View style={{ flex: 1 }}>
                      <Text variant="bodySm" weight="medium">{item.city}</Text>
                      <Text variant="caption" tone="muted" style={{ marginTop: 2 }}>{item.country} - {item.timezone}</Text>
                    </View>
                    {selectedPlace && <Check size={18} color={color.accent} strokeWidth={2} />}
                  </View>
                </Card>
              );
            }}
          />
        </PageContainer>
      </Modal>
    </PageContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center' },
  styleCard: { marginBottom: spacing.sm },
  styleCardActive: { borderColor: color.accentBorder },
  iconWrap: {
    width: 36, height: 36, borderRadius: radius.md,
    backgroundColor: color.surfaceElevated, borderWidth: 1, borderColor: color.border,
    alignItems: 'center', justifyContent: 'center',
  },
  badge: {
    paddingHorizontal: spacing.sm, paddingVertical: 4,
    borderRadius: radius.sm, backgroundColor: color.surfaceElevated,
  },
  input: {
    marginTop: spacing.sm,
    borderWidth: 1, borderColor: color.border, borderRadius: radius.md,
    padding: spacing.md, color: color.textPrimary, backgroundColor: color.surface,
  },
  placeSelector: { flexDirection: 'row', alignItems: 'center' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  searchRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderColor: color.border, backgroundColor: color.surface,
    borderRadius: radius.md, paddingHorizontal: spacing.md,
    marginTop: spacing.md, marginBottom: spacing.md,
  },
  searchInput: { flex: 1, padding: spacing.md, paddingLeft: spacing.sm, color: color.textPrimary },
  placeRow: { borderRadius: 0, borderWidth: 0, borderBottomWidth: 1, borderBottomColor: color.border },
  placeRowInner: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, paddingHorizontal: spacing.sm },
});
