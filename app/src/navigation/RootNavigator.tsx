import React, { useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  NavigationContainer, DarkTheme, Theme, NavigationContainerRef,
} from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { RootStackParamList, MainTabParamList } from './types';
import { color, spacing } from '../theme/tokens';
import { BlurTargetView } from 'expo-blur';
import { LoginRequiredSheet } from '../components/LoginRequired';
import { BottomNavBar } from '../components/BottomNavBar';
import { useUserProfile } from '../context/UserProfileContext';
import { useLanguage } from '../context/LanguageContext';
import { useOnboardingIntro } from '../context/OnboardingIntroContext';
import { useWelcomeAuth } from '../context/WelcomeAuthContext';
import { useAstrologyOnboardingStatus } from '../context/AstrologyOnboardingStatus';
import { useAuth } from '../context/AuthContext';
import { FloatingAIButton } from '../components/FloatingAIButton';
import { UpgradeButton } from '../components/UpgradeButton';
import { useIsPremium } from '../hooks/useIsPremium';
import { initSessionTracking, trackScreenChange } from '../services/sessionTracker';
import { setAccountRequiredHandler } from '../services/apiRequest';

import { LanguageSelectScreen } from '../screens/onboarding/LanguageSelectScreen';
import { IntroScreen } from '../screens/onboarding/IntroScreen';
import { WelcomeAuthScreen } from '../screens/onboarding/WelcomeAuthScreen';
import { OnboardingScreen } from '../screens/onboarding/OnboardingScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { PalmHubScreen } from '../screens/palm/PalmHubScreen';
import { DiscoverScreen } from '../screens/discover/DiscoverScreen';
import { ReportsHubScreen } from '../screens/reports/ReportsHubScreen';
import { WellnessScreen } from '../screens/wellness/WellnessScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { PalmIntroScreen } from '../screens/palm/PalmIntroScreen';
import { PalmCaptureScreen } from '../screens/palm/PalmCaptureScreen';
import { PalmAnalyzingScreen } from '../screens/palm/PalmAnalyzingScreen';
import { PalmReportScreen } from '../screens/palm/PalmReportScreen';
import { PalmHistoryScreen } from '../screens/palm/PalmHistoryScreen';
import { CompanionScreen } from '../screens/companion/CompanionScreen';
import { PaywallScreen } from '../screens/paywall/PaywallScreen';
import { TarotLandingScreen } from '../screens/tarot/TarotLandingScreen';
import { TarotCategoryScreen } from '../screens/tarot/TarotCategoryScreen';
import { TarotSpreadScreen } from '../screens/tarot/TarotSpreadScreen';
import { TarotDrawScreen } from '../screens/tarot/TarotDrawScreen';
import { TarotReportScreen } from '../screens/tarot/TarotReportScreen';
import { TarotHistoryScreen } from '../screens/tarot/TarotHistoryScreen';
import { AstrologyLandingScreen } from '../screens/astrology/AstrologyLandingScreen';
import { AstrologyProfileSetupScreen } from '../screens/astrology/AstrologyProfileSetupScreen';
import { AstrologyOnboardingStack } from './AstrologyOnboardingStack';
import { DailyHoroscopeScreen } from '../screens/astrology/DailyHoroscopeScreen';
import { RelationshipsScreen } from '../screens/astrology/RelationshipsScreen';
import { ConnectPartnerScreen } from '../screens/astrology/ConnectPartnerScreen';
import { RelationshipReportScreen } from '../screens/astrology/RelationshipReportScreen';
import { AstrologyHistoryScreen } from '../screens/astrology/AstrologyHistoryScreen';
import { AstrologyNotificationSettingsScreen } from '../screens/astrology/AstrologyNotificationSettingsScreen';
import { SelectAstrologyProfileScreen } from '../screens/astrology/SelectAstrologyProfileScreen';
import { KundliStyleScreen } from '../screens/astrology/KundliStyleScreen';
import { KundliResultScreen } from '../screens/astrology/KundliResultScreen';
import { SoulEnergyReadingScreen } from '../screens/astrology/SoulEnergyReadingScreen';
import { LanguageScreen } from '../screens/profile/LanguageScreen';
import { EditProfileScreen } from '../screens/profile/EditProfileScreen';
import { AccountManagementScreen } from '../screens/profile/AccountManagementScreen';
import { AppearanceScreen } from '../screens/profile/AppearanceScreen';
import { SavedReadingsScreen } from '../screens/profile/SavedReadingsScreen';
import { HelpScreen } from '../screens/profile/HelpScreen';
import { SoulmateIntroScreen } from '../screens/soulmate/SoulmateIntroScreen';
import { SoulmateQuestionnaireScreen } from '../screens/soulmate/SoulmateQuestionnaireScreen';
import { SoulmatePaymentScreen } from '../screens/soulmate/SoulmatePaymentScreen';
import { SoulmateGeneratingScreen } from '../screens/soulmate/SoulmateGeneratingScreen';
import { SoulmateResultScreen } from '../screens/soulmate/SoulmateResultScreen';
import { SoulmateHistoryScreen } from '../screens/soulmate/SoulmateHistoryScreen';
import { GemstoneLandingScreen } from '../screens/gemstone/GemstoneLandingScreen';
import { GemstoneGoalScreen } from '../screens/gemstone/GemstoneGoalScreen';
import { GemstoneReportScreen } from '../screens/gemstone/GemstoneReportScreen';
import { GemstoneHistoryScreen } from '../screens/gemstone/GemstoneHistoryScreen';
import { VastuLandingScreen } from '../screens/vastu/VastuLandingScreen';
import { VastuCompassScreen } from '../screens/vastu/VastuCompassScreen';
import { VastuPropertyFormScreen } from '../screens/vastu/VastuPropertyFormScreen';
import { VastuReportScreen } from '../screens/vastu/VastuReportScreen';
import { VastuHistoryScreen } from '../screens/vastu/VastuHistoryScreen';
import { AdminEntryScreen } from '../screens/admin/AdminEntryScreen';
import { AuthScreen } from '../screens/auth/AuthScreen';
import { AssistantChatScreen } from '../screens/assistant/AssistantChatScreen';
import { AssistantHistoryScreen } from '../screens/assistant/AssistantHistoryScreen';
import { MoonSignScreen } from '../screens/astrology/MoonSignScreen';
import { WesternAstrologyScreen } from '../screens/astrology/WesternAstrologyScreen';
import { HoroscopesScreen } from '../screens/horoscopes/HoroscopesScreen';
import { HoroscopeLauncherScreen } from '../screens/horoscopes/HoroscopeLauncherScreen';
import { NumerologyScreen } from '../screens/numerology/NumerologyScreen';
import { MyReportsScreen } from '../screens/reports/MyReportsScreen';
import { AdminOverviewScreen } from '../screens/admin/AdminOverviewScreen';
import { AdminUsersScreen } from '../screens/admin/AdminUsersScreen';
import { AdminUserDetailScreen } from '../screens/admin/AdminUserDetailScreen';
import { AdminFeaturesScreen } from '../screens/admin/AdminFeaturesScreen';
import { AdminSystemScreen } from '../screens/admin/AdminSystemScreen';
import { MoodCheckInScreen } from '../screens/wellness/MoodCheckInScreen';
import { JournalScreen } from '../screens/wellness/JournalScreen';
import { JournalEditorScreen } from '../screens/wellness/JournalEditorScreen';
import { HabitsScreen } from '../screens/wellness/HabitsScreen';
import { MoodHistoryScreen } from '../screens/wellness/MoodHistoryScreen';
import { BreathingTechniquesScreen } from '../screens/wellness/BreathingTechniquesScreen';
import { BreathingSessionScreen } from '../screens/wellness/BreathingSessionScreen';
import { ChallengesScreen } from '../screens/wellness/ChallengesScreen';
import { ChallengeDetailScreen } from '../screens/wellness/ChallengeDetailScreen';
import { MeditationScreen } from '../screens/wellness/MeditationScreen';
import { MeditationPlayerScreen } from '../screens/wellness/MeditationPlayerScreen';
import { GoalsScreen } from '../screens/wellness/GoalsScreen';
import { GoalDetailScreen, GoalsCompletedScreen } from '../screens/wellness/GoalDetailScreen';
import { AffirmationDetailScreen } from '../screens/wellness/AffirmationDetailScreen';
import { InspirationBrowseScreen } from '../screens/wellness/InspirationBrowseScreen';
import { NotificationSettingsScreen } from '../screens/wellness/NotificationSettingsScreen';
import { MatchDashboardScreen } from '../screens/match/MatchDashboardScreen';
import { PastMatchesScreen } from '../screens/match/PastMatchesScreen';
import { MatchReportDetailScreen } from '../screens/match/MatchReportDetailScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

const navTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: color.bg,
    card: color.surface,
    primary: color.accent,
    border: color.border,
    text: color.textPrimary,
  },
};

function MainTabs() {
  const { t } = useTranslation();
  // One blur target per tab: the glass bar blurs whichever screen is behind it (required for blur on Android).
  const blurTargets = useRef<Record<string, React.RefObject<React.ComponentRef<typeof View> | null>>>({});
  const blurTargetFor = (name: string) => (blurTargets.current[name] ??= React.createRef<React.ComponentRef<typeof View>>());
  const tabLabel: Record<keyof MainTabParamList, string> = {
    Home: t('nav.home'),
    PalmScan: t('nav.palmScan'),
    Discover: t('nav.discover'),
    Reports: t('nav.reports'),
    Wellness: t('nav.wellness'),
    Profile: t('nav.profile'),
  };

  return (
    <Tabs.Navigator
      // Tabs slide a little towards the side you are moving to.
      screenOptions={{ headerShown: false, animation: 'shift' }}
      // Fully custom bar (see components/BottomNavBar.tsx) - the floating
      // glass capsule, its ambient glow and the per-tab animation all live
      // there; this screen only still owns which 5 real screens exist and
      // what each is labelled, exactly as before.
      tabBar={(props) => <BottomNavBar {...props} blurTarget={blurTargetFor(props.state.routes[props.state.index].name)} />}
      screenLayout={({ children, route }) => (
        <BlurTargetView ref={blurTargetFor(route.name)} style={{ flex: 1 }}>
          {children}
        </BlurTargetView>
      )}
    >
      <Tabs.Screen name="Home" component={HomeScreen} options={{ title: tabLabel.Home }} />
      <Tabs.Screen name="PalmScan" component={PalmHubScreen} options={{ title: tabLabel.PalmScan }} />
      <Tabs.Screen name="Discover" component={DiscoverScreen} options={{ title: tabLabel.Discover }} />
      <Tabs.Screen name="Reports" component={ReportsHubScreen} options={{ title: tabLabel.Reports }} />
      <Tabs.Screen name="Wellness" component={WellnessScreen} options={{ title: tabLabel.Wellness }} />
      <Tabs.Screen name="Profile" component={ProfileScreen} options={{ title: tabLabel.Profile }} />
    </Tabs.Navigator>
  );
}

/** Maps a route name to the assistant's feature context. Screens not listed
 * here get `null` (general conversation, e.g. Home). */
const ROUTE_TO_FEATURE: Partial<Record<keyof RootStackParamList | keyof MainTabParamList, string>> = {
  TarotLanding: 'tarot', TarotCategory: 'tarot', TarotSpread: 'tarot',
  TarotDraw: 'tarot', TarotReport: 'tarot', TarotHistory: 'tarot',
  AstrologyLanding: 'astrology', AstrologyProfileSetup: 'astrology', DailyHoroscope: 'astrology',
  Relationships: 'astrology', ConnectPartner: 'astrology', RelationshipReport: 'astrology',
  AstrologyHistory: 'astrology', MoonSign: 'astrology', WesternAstrology: 'astrology',
  SelectAstrologyProfile: 'astrology', KundliStyle: 'astrology', KundliResult: 'astrology', SoulEnergyReading: 'astrology',
  GemstoneLanding: 'gemstone', GemstoneGoal: 'gemstone', GemstoneReport: 'gemstone', GemstoneHistory: 'gemstone',
  VastuLanding: 'vastu', VastuCompass: 'vastu', VastuPropertyForm: 'vastu', VastuReport: 'vastu', VastuHistory: 'vastu',
  PalmScan: 'palm', PalmReport: 'palm',
  Reports: 'matching', Match: 'matching', MatchPastMatches: 'matching', MatchReportDetail: 'matching',
};

const MAIN_TAB_ROUTE_NAMES = new Set<keyof MainTabParamList>(['Home', 'PalmScan', 'Discover', 'Reports', 'Wellness', 'Profile']);

/** The floating "Ask AI" button appears on every main dashboard tab (Home,
 * Palm Scan, Discover, Wellness, Profile), but never once the user drills
 * into a feature's sub-screens (e.g. TarotLanding, DailyHoroscope,
 * GemstoneReport) - those are reached by pushing onto the stack, so they're
 * simply everything outside MAIN_TAB_ROUTE_NAMES. */
const SHOW_FLOATING_BUTTON_ON = MAIN_TAB_ROUTE_NAMES;

export function RootNavigator() {
  const { profile, loading: profileLoading } = useUserProfile();
  const { hasSelectedLanguage, loading: languageLoading } = useLanguage();
  const { hasSeenIntro, loading: introLoading } = useOnboardingIntro();
  const { hasSeenWelcomeAuth, loading: welcomeAuthLoading } = useWelcomeAuth();
  // Astrology-onboarding status (system/DOB/TOB/place/confirm) is derived
  // from the real BirthProfile + OnboardingDraft records, not a separate
  // flag - see context/AstrologyOnboardingStatus.tsx. `profile` above is
  // UserIdentity only (name/gender); a user can have that and still need
  // this step, which is exactly the migration path for every pre-existing
  // user (UserIdentity with no BirthProfile at all).
  const { step: astrologyStep, loading: astrologyStepLoading } = useAstrologyOnboardingStatus();
  const insets = useSafeAreaInsets();
  const navRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const [currentRouteName, setCurrentRouteName] = useState<string | undefined>('Home');
  const { isGuest } = useAuth();
  const [loginSheetVisible, setLoginSheetVisible] = useState(false);

  // Must stay above the loading early-return below (hooks cannot run conditionally).
  const isPremium = useIsPremium(currentRouteName);

  // Every *Api.ts call funnels through apiRequest.ts's request(); wiring the
  // handler here (always mounted once the app is past its initial loading
  // gate) means ANY screen's attempt at a guest-gated action - submitting a
  // palm scan, drawing tarot cards, saving a journal entry, checking a
  // compatibility match, etc. - pops this same sheet in place, instead of
  // each screen needing its own isGuest plumbing. See loginGate.ts on the
  // server for exactly which actions that is (writes to a service, plus a
  // handful of reads that themselves generate a reading) - everything else
  // (browsing, setup, analytics) already works for guests and never fires this.
  useEffect(() => {
    setAccountRequiredHandler(() => setLoginSheetVisible(true));
    return () => setAccountRequiredHandler(null);
  }, []);

  const needsAstrologyOnboarding = !!profile && astrologyStep !== null && astrologyStep !== 'done';

  if (profileLoading || languageLoading || introLoading || welcomeAuthLoading || (!!profile && astrologyStepLoading)) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={color.accent} />
      </View>
    );
  }

  const showFloatingButton = !!profile && SHOW_FLOATING_BUTTON_ON.has(currentRouteName as keyof MainTabParamList);
  const screenContext = currentRouteName ? ROUTE_TO_FEATURE[currentRouteName as keyof RootStackParamList] : undefined;
  const onMainTab = MAIN_TAB_ROUTE_NAMES.has(currentRouteName as keyof MainTabParamList);
  // The floating glass capsule (BottomNavBar) sits at `insets.bottom +
  // spacing.sm` from the screen edge and is 64 tall, so its top edge is at
  // `insets.bottom + spacing.sm + 64`. The AI orb's own resting position is
  // `spacing.xl + bottomOffset` from the bottom, and should land just
  // slightly overlapping that top edge (the "raised above the capsule"
  // look) rather than stacked cleanly on top of it with a gap. Only applies
  // when a tab screen is active; stack screens have no capsule to clear.
  // The Wellness home screen's redesigned bottom sections (Habit journey
  // rows, the Goals snippet) run interactive rows all the way to the
  // bottom of the scroll content, so it gets extra clearance on top of
  // that so the orb never sits on top of a tappable row.
  const capsuleTopEdge = insets.bottom + spacing.sm + 64;
  const bottomOffset = onMainTab
    // Bottom-right, just above the capsule: with five tabs a centred orb would cover the middle one.
    ? capsuleTopEdge - spacing.xl + spacing.sm + (currentRouteName === 'Wellness' ? 28 : 0)
    : insets.bottom;

  return (
    <NavigationContainer
      theme={navTheme}
      ref={navRef}
      onReady={() => {
        const name = navRef.current?.getCurrentRoute()?.name;
        setCurrentRouteName(name);
        // First real route name of this app-open - starts the session
        // with a true entryScreen instead of the 'Home' placeholder state
        // initializes with (see Phase 2's Session Intelligence).
        initSessionTracking(name ?? null);
      }}
      onStateChange={() => {
        const name = navRef.current?.getCurrentRoute()?.name;
        setCurrentRouteName(name);
        trackScreenChange(name, name ? ROUTE_TO_FEATURE[name as keyof RootStackParamList] : undefined);
      }}
    >
      <Stack.Navigator
        screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
        // Guests can look around and open any screen; the moment they try something
        // that actually needs an account, the ACCOUNT_REQUIRED-driven sheet below
        // (not a per-route gate here) prompts them to log in.
      >
        {!hasSeenWelcomeAuth && !profile ? (
          // The very first screen a new user sees: sign in, or continue as a guest.
          <>
            <Stack.Screen name="WelcomeAuth" component={WelcomeAuthScreen} />
            <Stack.Screen name="Auth" component={AuthScreen} />
          </>
        ) : !hasSelectedLanguage ? (
          <Stack.Screen name="LanguageSelect" component={LanguageSelectScreen} />
        ) : !hasSeenIntro ? (
          <Stack.Screen name="OnboardingIntro" component={IntroScreen} />
        ) : !profile ? (
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
        ) : needsAstrologyOnboarding ? (
          <Stack.Screen name="AstrologyOnboarding" key={astrologyStep}>
            {() => <AstrologyOnboardingStack initialStep={astrologyStep as 'system' | 'dob' | 'tob' | 'place' | 'confirm'} />}
          </Stack.Screen>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="PalmIntro" component={PalmIntroScreen} />
            <Stack.Screen name="PalmCapture" component={PalmCaptureScreen} />
            <Stack.Screen name="PalmAnalyzing" component={PalmAnalyzingScreen} />
            <Stack.Screen name="PalmReport" component={PalmReportScreen} />
            <Stack.Screen name="PalmHistory" component={PalmHistoryScreen} />
            <Stack.Screen name="Companion" component={CompanionScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            {/* Centralized assistant, distinct from the narrower Companion (wellness/palmistry) chat above -
                reasons across all of the user's real tarot/astrology/gemstone/vastu/palm data. */}
            {/* fullScreenModal, not modal - 'modal' renders as an iOS page
                sheet (peeks the previous screen above it, inset top/bottom
                safe areas computed for a sheet rather than the full window),
                which both wastes space as a dead gap at the top and throws
                off the keyboard-avoiding math on this screen, letting the
                keyboard cover the input. fullScreenModal covers the whole
                window like any other pushed screen while still presenting
                with the modal slide-up transition. */}
            <Stack.Screen name="AssistantChat" component={AssistantChatScreen} options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="AssistantHistory" component={AssistantHistoryScreen} />
            <Stack.Screen name="Paywall" component={PaywallScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="TarotLanding" component={TarotLandingScreen} />
            <Stack.Screen name="TarotCategory" component={TarotCategoryScreen} />
            <Stack.Screen name="TarotSpread" component={TarotSpreadScreen} />
            <Stack.Screen name="TarotDraw" component={TarotDrawScreen} />
            <Stack.Screen name="TarotReport" component={TarotReportScreen} />
            <Stack.Screen name="TarotHistory" component={TarotHistoryScreen} />
            <Stack.Screen name="AstrologyLanding" component={AstrologyLandingScreen} />
            <Stack.Screen name="AstrologyProfileSetup" component={AstrologyProfileSetupScreen} />
            <Stack.Screen name="DailyHoroscope" component={DailyHoroscopeScreen} />
            <Stack.Screen name="Relationships" component={RelationshipsScreen} />
            <Stack.Screen name="ConnectPartner" component={ConnectPartnerScreen} />
            <Stack.Screen name="RelationshipReport" component={RelationshipReportScreen} />
            <Stack.Screen name="AstrologyHistory" component={AstrologyHistoryScreen} />
            <Stack.Screen name="AstrologyNotificationSettings" component={AstrologyNotificationSettingsScreen} />
            <Stack.Screen name="SelectAstrologyProfile" component={SelectAstrologyProfileScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
            <Stack.Screen name="KundliStyle" component={KundliStyleScreen} />
            <Stack.Screen name="KundliResult" component={KundliResultScreen} />
            <Stack.Screen name="SoulEnergyReading" component={SoulEnergyReadingScreen} />
            <Stack.Screen name="MoonSign" component={MoonSignScreen} />
            <Stack.Screen name="WesternAstrology" component={WesternAstrologyScreen} />
            <Stack.Screen name="Horoscopes" component={HoroscopesScreen} />
            <Stack.Screen name="HoroscopeLauncher" component={HoroscopeLauncherScreen} />
            <Stack.Screen name="Numerology" component={NumerologyScreen} />
            <Stack.Screen name="MyReports" component={MyReportsScreen} />
            {/* Opened from the card on Home (not a bottom tab). */}
            <Stack.Screen name="Match" component={MatchDashboardScreen} />
            <Stack.Screen name="MatchPastMatches" component={PastMatchesScreen} />
            <Stack.Screen name="MatchReportDetail" component={MatchReportDetailScreen} />
            <Stack.Screen name="Language" component={LanguageScreen} />
            <Stack.Screen name="EditProfile" component={EditProfileScreen} />
            <Stack.Screen name="AccountManagement" component={AccountManagementScreen} />
            <Stack.Screen name="Appearance" component={AppearanceScreen} />
            <Stack.Screen name="SavedReadings" component={SavedReadingsScreen} />
            <Stack.Screen name="Help" component={HelpScreen} />
            <Stack.Screen name="SoulmateIntro" component={SoulmateIntroScreen} />
            <Stack.Screen name="SoulmateQuestionnaire" component={SoulmateQuestionnaireScreen} />
            <Stack.Screen name="SoulmatePayment" component={SoulmatePaymentScreen} />
            <Stack.Screen name="SoulmateGenerating" component={SoulmateGeneratingScreen} options={{ gestureEnabled: false }} />
            <Stack.Screen name="SoulmateResult" component={SoulmateResultScreen} />
            <Stack.Screen name="SoulmateHistory" component={SoulmateHistoryScreen} />
            <Stack.Screen name="GemstoneLanding" component={GemstoneLandingScreen} />
            <Stack.Screen name="GemstoneGoal" component={GemstoneGoalScreen} />
            <Stack.Screen name="GemstoneReport" component={GemstoneReportScreen} />
            <Stack.Screen name="GemstoneHistory" component={GemstoneHistoryScreen} />
            <Stack.Screen name="VastuLanding" component={VastuLandingScreen} />
            <Stack.Screen name="VastuCompass" component={VastuCompassScreen} />
            <Stack.Screen name="VastuPropertyForm" component={VastuPropertyFormScreen} />
            <Stack.Screen name="VastuReport" component={VastuReportScreen} />
            <Stack.Screen name="VastuHistory" component={VastuHistoryScreen} />

            <Stack.Screen name="MoodCheckIn" component={MoodCheckInScreen} />
            <Stack.Screen name="Journal" component={JournalScreen} />
            <Stack.Screen name="JournalEditor" component={JournalEditorScreen} />
            <Stack.Screen name="Habits" component={HabitsScreen} />
            <Stack.Screen name="MoodHistory" component={MoodHistoryScreen} />
            <Stack.Screen name="BreathingTechniques" component={BreathingTechniquesScreen} />
            <Stack.Screen name="BreathingSession" component={BreathingSessionScreen} />
            <Stack.Screen name="Challenges" component={ChallengesScreen} />
            <Stack.Screen name="ChallengeDetail" component={ChallengeDetailScreen} />
            <Stack.Screen name="Meditation" component={MeditationScreen} />
            <Stack.Screen name="MeditationPlayer" component={MeditationPlayerScreen} />
            <Stack.Screen name="Goals" component={GoalsScreen} />
            <Stack.Screen name="GoalDetail" component={GoalDetailScreen} />
            <Stack.Screen name="GoalsCompleted" component={GoalsCompletedScreen} />
            <Stack.Screen name="AffirmationDetail" component={AffirmationDetailScreen} />
            <Stack.Screen name="InspirationBrowse" component={InspirationBrowseScreen} />
            <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
            <Stack.Screen name="Auth" component={AuthScreen} />

            {/* Hidden admin panel - not reachable from any tab or visible menu.
                Reached only via a long-press on the Profile screen's name.
                See AdminEntryScreen for the (prototype-grade) access check. */}
            <Stack.Screen name="AdminEntry" component={AdminEntryScreen} />
            <Stack.Screen name="AdminOverview" component={AdminOverviewScreen} />
            <Stack.Screen name="AdminUsers" component={AdminUsersScreen} />
            <Stack.Screen name="AdminUserDetail" component={AdminUserDetailScreen} />
            <Stack.Screen name="AdminFeatures" component={AdminFeaturesScreen} />
            <Stack.Screen name="AdminSystem" component={AdminSystemScreen} />
          </>
        )}
      </Stack.Navigator>
      {showFloatingButton && (
        <FloatingAIButton
          bottomOffset={bottomOffset}
          onPress={() => navRef.current?.navigate('AssistantChat', screenContext ? { screenContext } : undefined)}
        />
      )}
      {showFloatingButton && !isPremium && (
        <UpgradeButton onPress={() => navRef.current?.navigate('Paywall')} />
      )}
      {/* `isGuest` in the visible check (not a separate effect that calls setState) means the sheet closes itself
          the instant a sign-up/log-in succeeds, with no extra render-cascading effect. */}
      <LoginRequiredSheet visible={loginSheetVisible && isGuest} onClose={() => setLoginSheetVisible(false)} />
    </NavigationContainer>
  );
}
