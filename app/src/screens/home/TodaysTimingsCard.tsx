import React, { useEffect, useState } from 'react';
import {
  Dimensions, LayoutAnimation, Platform, Pressable, ScrollView, StyleSheet, UIManager, View,
  NativeSyntheticEvent, NativeScrollEvent,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Send, Sparkles, Sun, Clock, Target, ShieldAlert, OctagonAlert, Ban, LucideIcon } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Floating } from '../../components/Floating';
import { Card } from '../../components/Card';
import { Text } from '../../components/Text';
import { color, radius, spacing, typography } from '../../theme/tokens';
import { RootStackParamList } from '../../navigation/types';
import { astrologyApi } from '../../services/astrologyApi';
import { ActivityCategory, DailyTimings, SerializedChoghadiyaWindow, SerializedTimeWindow } from '../../types/astrology';
import { formatClockTime } from '../../utils/formatDate';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = Math.round(SCREEN_WIDTH * 0.88);
const CARD_GAP = spacing.sm;

// Old architecture on Android needs this opted in explicitly; the new
// architecture (Fabric) and iOS both support LayoutAnimation without it.
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
// Quick (150ms) height-only transition - fast enough to feel like it's
// keeping up with the swipe rather than visibly lagging behind it.
const LAYOUT_ANIMATION_CONFIG = {
  duration: 150,
  update: { type: LayoutAnimation.Types.easeInEaseOut },
};

type Phase = 'before' | 'active' | 'after';
type Tone = 'success' | 'warning' | 'danger' | 'muted';

function phaseOf(startIso: string, endIso: string, now: Date): Phase {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  const t = now.getTime();
  return t < start ? 'before' : t > end ? 'after' : 'active';
}

function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Tone for a window's pill relative to right now - "good" means
 * favorable-and-active reads success, inauspicious-and-active reads danger,
 * so the same phase (active) colours differently for Rahu Kaal vs Abhijit
 * Muhurat. */
function toneFor(t: { startIso: string; endIso: string; now: Date; activeIsGood: boolean }): Tone {
  const phase = phaseOf(t.startIso, t.endIso, t.now);
  if (phase === 'active') return t.activeIsGood ? 'success' : 'danger';
  if (phase === 'before') return t.activeIsGood ? 'muted' : 'warning';
  return 'muted';
}

function captionFor(t: { startIso: string; endIso: string; now: Date }): string {
  const phase = phaseOf(t.startIso, t.endIso, t.now);
  if (phase === 'active') return 'Active now';
  if (phase === 'before') return `Starts in ${formatDuration(new Date(t.startIso).getTime() - t.now.getTime())}`;
  return 'Ended for today';
}

const ACTIVITIES: { key: ActivityCategory; label: string }[] = [
  { key: 'career', label: 'Career' },
  { key: 'business', label: 'Business' },
  { key: 'finance', label: 'Finance' },
  { key: 'relationships', label: 'Relationships' },
  { key: 'travel', label: 'Travel' },
  { key: 'education', label: 'Education' },
];

/** A single pill combining the real time range AND its live status,
 * coloured by tone - e.g. a green "8:45 PM – 10:28 PM" pill when active and
 * favorable, amber when an inauspicious period is active. */
function TimePill({ start, end, tone, caption }: { start: string; end: string; tone: Tone; caption: string }) {
  const toneColor = tone === 'success' ? color.success : tone === 'warning' ? color.warning : tone === 'danger' ? color.danger : color.textSecondary;
  const toneBg = tone === 'success' ? color.successMuted : tone === 'warning' ? color.warningMuted : tone === 'danger' ? color.dangerMuted : color.surfaceHover;
  return (
    <View style={[styles.timePill, { backgroundColor: toneBg }]}>
      <Text variant="body" weight="semibold" style={{ color: toneColor }}>
        {formatClockTime(start)} – {formatClockTime(end)}
      </Text>
      <Text variant="caption" style={{ color: toneColor, marginTop: 1 }}>{caption}</Text>
    </View>
  );
}

/** Bottom-of-card "ask about this" row - a real, pre-written question in a
 * pill with a send button, matching the reference design's suggested-
 * question pills. Tapping it navigates into the assistant chat with the
 * question already typed into the input box (see AssistantChatScreen's
 * prefillMessage handling) - the user still taps send themselves. */
function SuggestedQuestionPill({ question }: { question: string }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <Pressable
      style={styles.questionPill}
      accessibilityRole="button"
      onPress={() => navigation.navigate('AssistantChat', { prefillMessage: question })}
    >
      <Text variant="bodySm" tone="secondary" style={{ flex: 1 }}>{question}</Text>
      <View style={styles.sendButton}>
        <Send size={15} color={color.onPrimary} />
      </View>
    </Pressable>
  );
}

function CardShell({
  icon: Icon, title, illustrationTint, children,
}: {
  icon: LucideIcon; title: string; illustrationTint: string; children: React.ReactNode;
}) {
  return (
    <View style={[styles.cardInner, { width: CARD_WIDTH }]}>
      <View style={styles.cardTopRow}>
        <Text style={styles.cardTitle}>{title}</Text>
        {/* A glowing, gently floating badge instead of an emoji: tinted glass disc, bright rim, line icon. */}
        <Floating size={46} tint={illustrationTint} style={{ marginTop: -2 }}>
          <LinearGradient
            colors={[illustrationTint + '55', illustrationTint + '14']}
            start={{ x: 0.1, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={[styles.iconBubble, { borderColor: illustrationTint + '99' }]}
          >
            <View style={[styles.iconSheen]} />
            <Icon size={22} color={illustrationTint} strokeWidth={1.8} />
          </LinearGradient>
        </Floating>
      </View>
      {children}
    </View>
  );
}

function ShubhMuhuratCard({ windows, now }: { windows: SerializedChoghadiyaWindow[]; now: Date }) {
  const current = windows.find((w) => phaseOf(w.start, w.end, now) === 'active');
  const next = windows.find((w) => phaseOf(w.start, w.end, now) === 'before');
  const shown = current ?? next;
  return (
    <CardShell icon={Sparkles} illustrationTint={color.gold} title="Shubh Muhurat">
      {shown ? (
        <>
          <TimePill start={shown.start} end={shown.end} tone={toneFor({ startIso: shown.start, endIso: shown.end, now, activeIsGood: true })} caption={captionFor({ startIso: shown.start, endIso: shown.end, now })} />
          <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.sm }}>
            {current ? 'A favorable window, active right now.' : 'The next favorable window coming up today.'}
          </Text>
        </>
      ) : (
        <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.sm }}>No more favorable windows remain today.</Text>
      )}
      <SuggestedQuestionPill question="What should I begin during this favorable window?" />
    </CardShell>
  );
}

function AbhijitMuhuratCard({ window: w, now }: { window: SerializedTimeWindow; now: Date }) {
  return (
    <CardShell icon={Sun} illustrationTint={color.gold} title="Abhijit Muhurat">
      <TimePill start={w.start} end={w.end} tone={toneFor({ startIso: w.start, endIso: w.end, now, activeIsGood: true })} caption={captionFor({ startIso: w.start, endIso: w.end, now })} />
      <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.sm }}>
        The window straddling true solar noon - traditionally considered auspicious for most activities.
      </Text>
      <SuggestedQuestionPill question="Is this a good time to start something important?" />
    </CardShell>
  );
}

function KaalCard({ title, window: w, now, description, question }: { title: string; window: SerializedTimeWindow; now: Date; description: string; question: string }) {
  const icon = title === 'Rahu Kaal' ? ShieldAlert : title === 'Yamaganda Kaal' ? OctagonAlert : Ban;
  return (
    <CardShell icon={icon} illustrationTint={color.danger} title={title}>
      <TimePill start={w.start} end={w.end} tone={toneFor({ startIso: w.start, endIso: w.end, now, activeIsGood: false })} caption={captionFor({ startIso: w.start, endIso: w.end, now })} />
      <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.sm }}>{description}</Text>
      <SuggestedQuestionPill question={question} />
    </CardShell>
  );
}

function ChoghadiyaCard({ windows, now }: { windows: SerializedChoghadiyaWindow[]; now: Date }) {
  const currentIndex = windows.findIndex((w) => phaseOf(w.start, w.end, now) === 'active');
  const current = currentIndex >= 0 ? windows[currentIndex] : undefined;
  const upcoming = (currentIndex >= 0 ? windows.slice(currentIndex + 1) : windows.filter((w) => phaseOf(w.start, w.end, now) === 'before')).slice(0, 3);
  const qualityWord = (q: SerializedChoghadiyaWindow['quality']) => (q === 'good' ? 'favorable' : q === 'bad' ? 'avoid' : 'neutral');
  const qualityTone = (q: SerializedChoghadiyaWindow['quality']): Tone => (q === 'good' ? 'success' : q === 'bad' ? 'danger' : 'warning');
  return (
    <CardShell icon={Clock} illustrationTint={color.accent} title={current?.name ?? 'Choghadiya'}>
      {current && <TimePill start={current.start} end={current.end} tone={qualityTone(current.quality)} caption={`${qualityWord(current.quality)} · active now`} />}
      {upcoming.length > 0 && (
        <View style={{ marginTop: spacing.md, gap: 6 }}>
          <Text variant="caption" tone="muted">UPCOMING</Text>
          {upcoming.map((w) => (
            <View key={`${w.start}-${w.name}`} style={styles.choghadiyaRow}>
              <Text variant="bodySm" tone="secondary" style={{ flex: 1 }}>{formatClockTime(w.start)} · {w.name}</Text>
              <Text variant="caption" style={{ color: qualityTone(w.quality) === 'success' ? color.success : qualityTone(w.quality) === 'danger' ? color.danger : color.warning }}>
                {qualityWord(w.quality)}
              </Text>
            </View>
          ))}
        </View>
      )}
      <SuggestedQuestionPill question="What should I do during the current Choghadiya period?" />
    </CardShell>
  );
}

function PersonalizedBestTimeCard({ timings, now }: { timings: DailyTimings; now: Date }) {
  const [activity, setActivity] = useState<ActivityCategory>('career');
  const best = timings.personalizedBestTimes[activity];
  const activityLabel = ACTIVITIES.find((a) => a.key === activity)?.label ?? activity;
  return (
    <CardShell icon={Target} illustrationTint={color.secondary} title="Best Time">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.xs }} contentContainerStyle={{ gap: spacing.xs }}>
        {ACTIVITIES.map((a) => (
          <Pressable key={a.key} onPress={() => setActivity(a.key)} style={[styles.activityChip, activity === a.key && styles.activityChipSelected]}>
            <Text variant="caption" weight={activity === a.key ? 'semibold' : 'regular'} tone={activity === a.key ? undefined : 'muted'} style={activity === a.key ? { color: color.onPrimary } : undefined}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {best ? (
        <>
          <TimePill start={best.window.start} end={best.window.end} tone={toneFor({ startIso: best.window.start, endIso: best.window.end, now, activeIsGood: true })} caption={captionFor({ startIso: best.window.start, endIso: best.window.end, now })} />
          <Text variant="bodySm" tone="secondary" style={{ marginTop: spacing.sm }}>{best.reason}</Text>
          <Text variant="caption" tone="muted" style={{ marginTop: spacing.xs }}>
            This is traditional guidance, not a guaranteed outcome.
          </Text>
        </>
      ) : (
        <Text variant="bodySm" tone="muted" style={{ marginTop: spacing.sm }}>No favorable window available for this activity today.</Text>
      )}
      <SuggestedQuestionPill question={`What should I begin during my best hours for ${activityLabel.toLowerCase()}?`} />
    </CardShell>
  );
}

export function TodaysTimingsCard({ localDate }: { localDate: string }) {
  const [timings, setTimings] = useState<DailyTimings | null>(null);
  const [failed, setFailed] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  // Each card's own natural content height, measured once it renders - the
  // row itself only ever reserves the CURRENTLY VISIBLE card's real height,
  // not a shared fixed/max height for all 7. A card with more real content
  // (e.g. Choghadiya's upcoming list) is taller; a shorter card (e.g.
  // Abhijit Muhurat) stays short, with no leftover blank space in either case.
  const [cardHeights, setCardHeights] = useState<Record<number, number>>({});
  const scrollRef = React.useRef<React.ElementRef<typeof ScrollView>>(null);

  useEffect(() => {
    let cancelled = false;
    astrologyApi.getTimings(localDate)
      .then((res) => { if (!cancelled) setTimings(res); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [localDate]);

  if (failed) return null; // honest omission - never a fabricated card
  if (!timings) return null; // loading - the card simply doesn't appear yet, no skeleton flash needed on a homepage
  if (!timings.dataAvailable) return null; // no birth location on file yet - nothing honest to show

  const now = new Date();
  const cards: React.ReactNode[] = [];
  if (timings.shubhMuhurat) cards.push(<ShubhMuhuratCard key="shubh" windows={timings.shubhMuhurat} now={now} />);
  if (timings.abhijitMuhurat) cards.push(<AbhijitMuhuratCard key="abhijit" window={timings.abhijitMuhurat} now={now} />);
  if (timings.rahuKaal) cards.push(<KaalCard key="rahu" title="Rahu Kaal" window={timings.rahuKaal} now={now} description="Traditionally inauspicious for starting new ventures." question="What should I avoid during Rahu Kaal today?" />);
  if (timings.yamagandaKaal) cards.push(<KaalCard key="yama" title="Yamaganda Kaal" window={timings.yamagandaKaal} now={now} description="Traditionally associated with obstacles - avoid starting important tasks." question="What should I avoid during Yamaganda Kaal today?" />);
  if (timings.gulikaKaal) cards.push(<KaalCard key="gulika" title="Gulika Kaal" window={timings.gulikaKaal} now={now} description="Traditionally associated with delays." question="What should I avoid during Gulika Kaal today?" />);
  if (timings.choghadiya) cards.push(<ChoghadiyaCard key="choghadiya" windows={timings.choghadiya} now={now} />);
  cards.push(<PersonalizedBestTimeCard key="personalized" timings={timings} now={now} />);

  // Fires on release (onScrollEndDrag, the instant the finger lifts) and
  // again once momentum settles - NOT on every onScroll frame. Calling
  // LayoutAnimation.configureNext (below) on every scroll frame animates
  // the WHOLE screen's next layout pass, not just this card, which visibly
  // broke unrelated elements elsewhere on the page (e.g. the header's
  // settings icon) while scrolling. Release-triggered is still fast - the
  // resize starts the moment the user lets go, not after a further delay.
  const updateActiveIndexFromOffset = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / (CARD_WIDTH + CARD_GAP));
    const clamped = Math.max(0, Math.min(cards.length - 1, index));
    setActiveIndex((prev) => {
      if (prev === clamped) return prev;
      LayoutAnimation.configureNext(LAYOUT_ANIMATION_CONFIG);
      return clamped;
    });
  };

  // The outer row is pinned to the ACTIVE card's own measured height (once
  // known) - this is what actually stops every card sharing one size: the
  // row itself only needs to be as tall as whichever card is currently in
  // view, so a short card never reserves a taller sibling's space, and a
  // genuinely taller card never gets clipped either. Falls back to the
  // first still-unmeasured card's eventual height on the very first render.
  const activeHeight = cardHeights[activeIndex];

  return (
    <View style={{ marginBottom: spacing.sm }}>
      <Text variant="label" tone="accent" style={{ marginBottom: spacing.sm, marginLeft: spacing.xs }}>
        TODAY&apos;S AUSPICIOUS TIMINGS
      </Text>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CARD_WIDTH + CARD_GAP}
        snapToAlignment="start"
        contentContainerStyle={{ gap: CARD_GAP, paddingRight: spacing.lg, alignItems: 'flex-start' }}
        onScrollEndDrag={updateActiveIndexFromOffset}
        onMomentumScrollEnd={updateActiveIndexFromOffset}
        style={activeHeight != null ? { height: activeHeight } : undefined}
      >
        {cards.map((c, i) => (
          <Card
            key={i}
            elevated
            padded={false}
            style={{ width: CARD_WIDTH }}
            onLayout={(e) => {
              const h = Math.ceil(e.nativeEvent.layout.height);
              setCardHeights((prev) => (prev[i] === h ? prev : { ...prev, [i]: h }));
            }}
          >
            {c}
          </Card>
        ))}
      </ScrollView>
      <View style={styles.dotsRow}>
        {cards.map((_, i) => (
          <Pressable
            key={i}
            onPress={() => { scrollRef.current?.scrollTo({ x: i * (CARD_WIDTH + CARD_GAP), animated: true }); setActiveIndex(i); }}
            style={[styles.dot, i === activeIndex && styles.dotActive]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardInner: {
    padding: spacing.md,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  cardTitle: {
    flex: 1,
    fontFamily: typography.fontFamily.serif,
    fontSize: typography.size.xxl,
    lineHeight: typography.lineHeight.xxl,
    color: color.textPrimary,
    marginRight: spacing.sm,
  },
  iconBubble: {
    width: 46, height: 46, borderRadius: 23,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, overflow: 'hidden',
  },
  iconSheen: {
    position: 'absolute', top: 2, left: 7, right: 7, height: 14, borderRadius: 7,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  iconEmoji: {
    fontSize: 22,
    lineHeight: 26,
  },
  timePill: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  choghadiyaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityChip: {
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  activityChipSelected: {
    backgroundColor: color.primary,
    borderColor: color.primary,
  },
  questionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    padding: spacing.xs,
    paddingLeft: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceHover,
    borderWidth: 1,
    borderColor: color.border,
  },
  sendButton: {
    width: 30, height: 30, borderRadius: 15,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.primary,
    marginLeft: spacing.xs,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: color.border,
  },
  dotActive: {
    width: 16,
    backgroundColor: color.accent,
  },
});
