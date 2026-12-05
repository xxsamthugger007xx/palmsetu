import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from '../../components/TextInput';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { Send, Sparkles, Copy, RotateCcw, ChevronDown, History, X } from 'lucide-react-native';
import { PageContainer } from '../../components/PageContainer';
import { Text } from '../../components/Text';
import { AssistantAvatar } from '../../components/AssistantAvatar';
import { LinearGradient } from 'expo-linear-gradient';
import { Card } from '../../components/Card';
import { IconButton } from '../../components/Button';
import { useUserProfile } from '../../context/UserProfileContext';
import { color, radius, spacing } from '../../theme/tokens';
import { assistantApi, AssistantMessage, PremiumCard } from '../../services/assistantApi';
import { streamAssistantMessage, StreamHandle } from '../../services/assistantStream';
import { questionsApi, QuestionBalance } from '../../services/questionsApi';
import { BuyQuestionsSheet } from '../../components/BuyQuestionsSheet';
import { AIThinkingOverlay } from '../../components/AIThinkingOverlay';
import { useTypewriter } from '../../hooks/useTypewriter';
import { formatChatTimestamp } from '../../utils/formatChatTimestamp';
import { formatLongDate } from '../../utils/formatDate';
import { useTranslation } from 'react-i18next';

type ChatItem = AssistantMessage & {
  pending?: boolean;
  failed?: boolean;
  /** Live stage label while the real pipeline runs, before the first answer
   * chunk arrives - drives AIThinkingOverlay. Cleared once streaming text
   * starts rendering. */
  stageLabel?: string;
  /** True only for a reply generated during this screen session (never for
   * messages loaded from conversation history), so the letter-by-letter
   * reveal plays once for a live reply and never replays an old one. */
  animate?: boolean;
};

function PremiumCardView({ card }: { card: PremiumCard }) {
  const navigation = useNavigation<any>();
  return (
    <Card elevated style={{ marginTop: spacing.sm, borderColor: color.accentBorder }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Sparkles size={16} color={color.accent} strokeWidth={1.75} />
        <Text variant="bodySm" weight="semibold" style={{ marginLeft: spacing.sm }}>{card.title}</Text>
      </View>
      <Text variant="caption" tone="secondary" style={{ marginTop: 4 }}>{card.description}</Text>
      <Pressable accessibilityRole="button"
        onPress={() => navigation.navigate('Paywall')}
        style={{ marginTop: spacing.sm, alignSelf: 'flex-start', backgroundColor: color.accent, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 14 }}
      >
        <Text variant="caption" weight="semibold" style={{ color: color.bg }}>{card.ctaLabel}</Text>
      </Pressable>
    </Card>
  );
}

/** Splits a finished assistant reply into separate blank-line-delimited
 * paragraphs, each rendered as its own stacked bubble - a longer reading
 * reads as a short sequence of distinct thoughts arriving one after another,
 * rather than one dense wall of text. Never splits while still streaming
 * (`pending`), so a mid-stream reply doesn't reflow its bubble layout as
 * more text arrives - it only takes effect once the full reply is in. */
function splitIntoParagraphs(text: string): string[] {
  const parts = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 0 ? parts : [text];
}

function AssistantBubbleContent({ text, pending, stageLabel, animate }: { text: string; pending?: boolean; stageLabel?: string; animate?: boolean }) {
  return (
    <View
      style={{
        backgroundColor: color.surfaceElevated,
        borderRadius: radius.xl,
        borderBottomLeftRadius: radius.sm,
        paddingVertical: spacing.sm + 2,
        paddingHorizontal: spacing.md,
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
      }}
    >
      {pending && !text ? <AIThinkingOverlay label={stageLabel} /> : <TypedAnswer text={text} active={!!animate} />}
    </View>
  );
}

function Bubble({ item, onCopy, onRetry }: { item: ChatItem; onCopy: (t: string) => void; onRetry?: () => void }) {
  const isUser = item.role === 'user';

  if (isUser) {
    return (
      <View style={{ alignSelf: 'flex-end', maxWidth: '88%', marginBottom: spacing.md }}>
        <LinearGradient
          colors={[color.primary, color.primaryDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: radius.xl,
            borderBottomRightRadius: radius.sm,
            paddingVertical: spacing.sm + 2,
            paddingHorizontal: spacing.md,
          }}
        >
          <TypedAnswer text={item.content} active={!!item.animate} userTone />
        </LinearGradient>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, paddingHorizontal: 2, justifyContent: 'flex-end' }}>
          <Text variant="caption" tone="muted">{formatChatTimestamp(item.createdAt)}</Text>
        </View>
      </View>
    );
  }

  // Finished replies split across multiple short sequential bubbles under
  // one avatar; a still-streaming reply stays a single growing bubble.
  const paragraphs = !item.pending && item.content ? splitIntoParagraphs(item.content) : [item.content];

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', alignSelf: 'flex-start', maxWidth: '88%', marginBottom: spacing.md }}>
      <View style={{ marginRight: spacing.xs, marginBottom: 2 }}><AssistantAvatar size={28} /></View>
      <View style={{ flexShrink: 1 }}>
        {paragraphs.map((p, i) => (
          <View key={i} style={{ marginBottom: i < paragraphs.length - 1 ? spacing.xs : 0 }}>
            <AssistantBubbleContent
              text={p}
              pending={item.pending}
              stageLabel={item.stageLabel}
              animate={item.animate}
            />
          </View>
        ))}
        {item.premiumCard && <PremiumCardView card={item.premiumCard} />}
        {!item.pending && (
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, paddingHorizontal: 2 }}>
            <Pressable accessibilityRole="button" onPress={() => onCopy(item.content)} style={{ marginRight: spacing.sm }}>
              <Copy size={14} color={color.textMuted} />
            </Pressable>
            {item.failed && onRetry && (
              <Pressable accessibilityRole="button" onPress={onRetry} style={{ marginRight: spacing.sm }}>
                <RotateCcw size={14} color={color.textMuted} />
              </Pressable>
            )}
            <Text variant="caption" tone="muted">{formatChatTimestamp(item.createdAt)}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

/**
 * Lightweight line-based renderer - no markdown library is pulled in since
 * none is already a dependency in app/package.json. Supports:
 *   - "## Heading" or a line that is only "**Heading**" -> bold heading text
 *   - "- item" -> bullet with a real glyph and indent
 *   - "**bold**" inline -> bold span
 *   - a line starting with "!! " -> a visually distinct "key insight"
 *     callout (documented marker syntax; the backend does not currently
 *     emit this, but the renderer supports it so a future prompt change can
 *     opt in without another client release)
 * Deliberately plain - no decorative emoji injection, per the "avoid
 * excessive emojis and unnecessary decorative cards" guidance.
 */
function renderInlineBold(line: string, baseKey: string, userTone?: boolean) {
  const parts = line.split(/(\*\*.+?\*\*)/g).filter((p) => p.length > 0);
  const tone = userTone ? { color: color.onPrimary } : undefined;
  return parts.map((part, i) => {
    const boldMatch = part.match(/^\*\*(.+)\*\*$/);
    if (boldMatch) {
      return (
        <Text key={`${baseKey}-${i}`} variant="bodySm" weight="semibold" style={tone}>
          {boldMatch[1]}
        </Text>
      );
    }
    return <Text key={`${baseKey}-${i}`} variant="bodySm" style={tone}>{part}</Text>;
  });
}

/** Wraps RichAnswer with the letter-by-letter reveal for a live reply
 * (`active`), while an already-finished/history message renders instantly. */
function TypedAnswer({ text, active, userTone }: { text: string; active: boolean; userTone?: boolean }) {
  const shown = useTypewriter(text, active);
  return <RichAnswer text={shown} userTone={userTone} />;
}

function RichAnswer({ text, userTone }: { text: string; userTone?: boolean }) {
  const lines = text.split('\n');
  const tone = userTone ? { color: color.onPrimary } : undefined;
  return (
    <View>
      {lines.map((line, idx) => {
        const key = `l-${idx}`;
        const trimmed = line.trim();
        if (!trimmed) return <View key={key} style={{ height: spacing.xs }} />;

        const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/) ?? trimmed.match(/^\*\*(.+)\*\*$/);
        if (headingMatch) {
          return (
            <Text key={key} variant="body" weight="semibold" style={[{ marginTop: spacing.xs, marginBottom: 2 }, tone]}>
              {headingMatch[1]}
            </Text>
          );
        }

        if (trimmed.startsWith('!! ')) {
          return (
            <View
              key={key}
              style={{
                backgroundColor: color.accentMuted,
                borderLeftWidth: 2,
                borderLeftColor: color.accent,
                borderRadius: radius.md,
                padding: spacing.sm,
                marginVertical: spacing.xs,
              }}
            >
              <Text variant="bodySm" weight="medium">{trimmed.slice(3)}</Text>
            </View>
          );
        }

        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <View key={key} style={{ flexDirection: 'row', paddingLeft: spacing.xs, marginBottom: 2 }}>
              <Text variant="bodySm" style={[{ marginRight: spacing.xs }, tone ?? { color: color.textSecondary }]}>{'•'}</Text>
              <Text variant="bodySm" style={[{ flex: 1 }, tone]}>{renderInlineBold(trimmed.slice(2), key, userTone)}</Text>
            </View>
          );
        }

        return (
          <Text key={key} variant="bodySm" style={[{ marginBottom: 2 }, tone]}>
            {renderInlineBold(trimmed, key, userTone)}
          </Text>
        );
      })}
    </View>
  );
}

const CONTEXT_LABELS: Record<string, string> = {
  tarot: 'Tarot',
  astrology: 'Kundli & Daily Cosmic Guidance',
  gemstone: 'Gemstone',
  vastu: 'Vastu',
  palm: 'Palmistry',
};

export function AssistantChatScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'AssistantChat'>>();
  const { profile } = useUserProfile();
  const insets = useSafeAreaInsets();
  const screenContext = route.params?.screenContext ?? null;
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(route.params?.conversationId ?? null);
  const [input, setInput] = useState('');
  const [suggested, setSuggested] = useState<string[]>([]);
  const [questionBalance, setQuestionBalance] = useState<QuestionBalance | null>(null);
  const [buySheetVisible, setBuySheetVisible] = useState(false);
  // Preserved exactly as typed while the buy sheet is open, and re-sent
  // automatically the moment payment is verified - "do not lose the user's
  // question during payment navigation".
  const pendingQuestionRef = useRef<string | null>(null);
  const listRef = useRef<FlatList>(null);
  const activeStreamRef = useRef<StreamHandle | null>(null);

  useEffect(() => {
    questionsApi.getBalance().then(setQuestionBalance).catch(() => {});
  }, []);

  const hasQuestionsLeft = !questionBalance || questionBalance.freeQuestionAvailable || questionBalance.subscriptionRemaining > 0 || questionBalance.purchasedBalance > 0;

  useEffect(() => {
    // Abort any in-flight stream on unmount so it never writes into a
    // screen that is no longer mounted.
    return () => activeStreamRef.current?.abort();
  }, []);

  useEffect(() => {
    assistantApi.getSuggestedQuestions().then((r) => setSuggested(r.questions)).catch(() => {});
  }, []);

  // Reopening an existing conversation (from history, or from a prior
  // floating-button session) loads its real history instead of starting
  // blank. If no specific conversationId was passed in (the common case -
  // the floating button and nav entry point don't pass one), auto-resume
  // the user's most recently updated conversation instead of silently
  // starting a new, empty one each time - the chat should stay where you
  // left it, not reset on every open. A brand new user with no saved
  // conversations yet still starts blank, which is correct.
  useEffect(() => {
    const existingId = route.params?.conversationId;
    if (existingId) {
      assistantApi.getConversation(existingId).then((c) => {
        setConversationId(c.id);
        setMessages(c.messages);
      }).catch(() => {});
      return;
    }
    assistantApi.listConversations().then((r) => {
      const mostRecent = r.items[0];
      if (!mostRecent) return; // no prior conversation - stay on the blank welcome state
      assistantApi.getConversation(mostRecent.id).then((c) => {
        setConversationId(c.id);
        setMessages(c.messages);
      }).catch(() => {});
    }).catch(() => {});
    // Intentionally runs once on mount only - resuming is a one-time thing
    // when the screen opens, not something that should re-fire and clobber
    // an in-progress chat on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // Zero questions left: never call the AI, open the purchase sheet
    // instead and keep the typed question safe to auto-resend after payment.
    if (!hasQuestionsLeft) {
      pendingQuestionRef.current = trimmed;
      setBuySheetVisible(true);
      return;
    }

    // Only one in-flight request at a time - a new send aborts whatever was
    // still streaming rather than letting two responses race into the list.
    activeStreamRef.current?.abort();

    setInput('');
    const userMsg: ChatItem = { role: 'user', content: trimmed, createdAt: new Date().toISOString() };
    const pendingMsg: ChatItem = { role: 'assistant', content: '', createdAt: new Date().toISOString(), pending: true, animate: true };
    setMessages((prev) => [...prev, userMsg, pendingMsg]);

    const updateLast = (patch: Partial<ChatItem>) => {
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last) next[next.length - 1] = { ...last, ...patch };
        return next;
      });
    };

    // Removes the optimistic user+pending bubbles this send just added -
    // used only when the server rejects the question before ever generating
    // a reply (PAYMENT_REQUIRED), so the chat never shows a question that
    // was never actually asked/answered.
    const rollBackOptimisticMessages = () => {
      setMessages((prev) => prev.slice(0, Math.max(0, prev.length - 2)));
    };

    const idempotencyKey = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    let accumulated = '';
    activeStreamRef.current = streamAssistantMessage(conversationId, trimmed, screenContext, {
      onStage: (stage) => updateLast({ stageLabel: stage.label }),
      onChunk: (chunk) => {
        accumulated += chunk;
        // First real content chunk: the thinking overlay disappears the
        // instant this fires, since RichAnswer only renders once content
        // is non-empty (see Bubble above).
        updateLast({ content: accumulated, pending: true });
      },
      onDone: (res) => {
        activeStreamRef.current = null;
        setConversationId(res.conversationId);
        setSuggested(res.suggestedFollowUps);
        if (res.questionBalance) setQuestionBalance(res.questionBalance);
        updateLast({
          content: accumulated || res.reply,
          detectedFeature: res.detectedFeature,
          premiumCard: res.premiumCard,
          pending: false,
          stageLabel: undefined,
        });
      },
      onError: (message, code) => {
        activeStreamRef.current = null;
        if (code === 'PAYMENT_REQUIRED') {
          // The client's own balance was stale (e.g. the free question was
          // just used on another device) - never show this as a failed
          // chat bubble, open the purchase sheet instead and keep the
          // question safe to auto-resend after payment.
          rollBackOptimisticMessages();
          setInput(trimmed);
          pendingQuestionRef.current = trimmed;
          questionsApi.getBalance().then(setQuestionBalance).catch(() => {});
          setBuySheetVisible(true);
          return;
        }
        // Premium monthly AI allowance used up: show the server's explanation, no retry (retrying can't help).
        const limitReached = code === 'AI_BUDGET_EXCEEDED';
        updateLast({
          content: limitReached ? message : 'Something went wrong. Tap to retry.',
          pending: false,
          failed: !limitReached,
          stageLabel: undefined,
        });
      },
    }, idempotencyKey);
  }, [conversationId, screenContext, hasQuestionsLeft]);

  const handlePurchased = useCallback((balance: QuestionBalance) => {
    setQuestionBalance(balance);
    setBuySheetVisible(false);
    const pending = pendingQuestionRef.current;
    pendingQuestionRef.current = null;
    // Submit the preserved question exactly once, automatically, now that
    // payment is verified and the balance is updated.
    if (pending) {
      setInput('');
      send(pending);
    }
  }, [send]);

  const handleFullAccessGranted = useCallback(() => {
    questionsApi.getBalance().then(setQuestionBalance).catch(() => {});
    setBuySheetVisible(false);
    const pending = pendingQuestionRef.current;
    pendingQuestionRef.current = null;
    if (pending) {
      setInput('');
      send(pending);
    }
  }, [send]);

  // A caller (e.g. a homepage card's suggested-question pill) can navigate
  // here with an already-written question to drop straight into the input
  // box - typed, but NOT sent, so the user still decides whether to send
  // it. Guarded with a ref so it only ever applies once per navigation,
  // never overwrites text the user has since typed on a later re-render.
  const prefillMessageRef = useRef(route.params?.prefillMessage);
  useEffect(() => {
    const message = prefillMessageRef.current;
    if (!message) return;
    prefillMessageRef.current = undefined;
    setInput(message);
  }, []);

  const copyToClipboard = useCallback((_text: string) => {
    // Clipboard API varies by RN setup in this repo; no-op placeholder kept
    // intentionally simple rather than adding a new native dependency.
  }, []);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Overrides PageContainer's default bottom clearance (reserved for the
          floating "Ask AI" button, which never renders on this screen - it
          IS the AI chat) - without this, a large dead gap sits below the
          input box for no reason. Top padding is similarly tightened to just
          the real safe-area inset, not the extra default breathing room
          every other (non-chat) screen wants. */}
      <PageContainer scroll={false} stars style={{ flex: 1, paddingTop: insets.top + spacing.xs, paddingBottom: insets.bottom + spacing.sm }}>
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            paddingBottom: spacing.sm, marginBottom: spacing.sm,
            borderBottomWidth: 1, borderBottomColor: color.borderSubtle,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
            <View>
              <AssistantAvatar size={36} />
              <View style={styles.onlineDot} />
            </View>
            <View style={{ marginLeft: spacing.sm, flexShrink: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text variant="body" weight="semibold" numberOfLines={1}>
                  {profile?.name ? t('ui.AssistantChatScreen.readingFor', { name: profile.name }) : t('ui.AssistantChatScreen.aiAstrologer')}
                </Text>
                <ChevronDown size={14} color={color.textMuted} style={{ marginLeft: 4 }} />
              </View>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {screenContext && CONTEXT_LABELS[screenContext] ? CONTEXT_LABELS[screenContext] : t('assistant.subtitle')}
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row' }}>
            <IconButton icon={History} onPress={() => navigation.navigate('AssistantHistory')} />
            <IconButton icon={X} onPress={() => navigation.goBack()} />
          </View>
        </View>

        {messages.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: spacing.xl }}>
            <LinearGradient
              colors={[color.primary, color.secondary]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.welcomeOrb}
            >
              <Sparkles size={28} color={color.onPrimary} />
            </LinearGradient>
            <Text variant="title" weight="semibold" style={{ marginTop: spacing.md, textAlign: 'center' }}>
              {profile?.name ? t('ui.AssistantChatScreen.welcomeName', { name: profile.name }) : t('ui.AssistantChatScreen.welcome')}
            </Text>
            <Text variant="bodySm" tone="secondary" style={{ marginTop: 2, textAlign: 'center' }}>
              {t('ui.AssistantChatScreen.whatsOnYourMind')}
            </Text>
            <View style={{ marginTop: spacing.lg, width: '100%', alignItems: 'center', gap: spacing.sm }}>
              {suggested.map((q) => (
                <Pressable
                  key={q}
                  accessibilityRole="button"
                  onPress={() => send(q)}
                  style={{ backgroundColor: color.surfaceElevated, borderRadius: radius.pill, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, maxWidth: '90%' }}
                >
                  <Text variant="bodySm" tone="secondary" style={{ textAlign: 'center' }}>{q}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <>
            <FlatList
              ref={listRef}
              data={messages}
              keyExtractor={(_, i) => String(i)}
              renderItem={({ item, index }) => (
                <Bubble item={item} onCopy={copyToClipboard} onRetry={() => send(messages[index - 1]?.content ?? '')} />
              )}
              onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingTop: spacing.xs, paddingBottom: spacing.sm }}
              showsVerticalScrollIndicator={false}
            />

            {suggested.length > 0 && (
              <FlatList
                data={suggested}
                keyExtractor={(q) => q}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: spacing.sm, flexGrow: 0 }}
                contentContainerStyle={{ paddingRight: spacing.sm }}
                renderItem={({ item: q }) => (
                  <Pressable accessibilityRole="button"
                    onPress={() => send(q)}
                    style={{ borderWidth: 1, borderColor: color.accentBorder, backgroundColor: color.accentMuted, borderRadius: radius.pill, minHeight: 38, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 14, marginLeft: spacing.sm }}
                  >
                    <Text variant="caption" style={{ color: color.highlight }}>{q}</Text>
                  </Pressable>
                )}
              />
            )}
          </>
        )}

        {questionBalance && questionBalance.freeQuestionAvailable && (
          <View
            style={{
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
              marginBottom: spacing.sm, paddingVertical: 8, paddingHorizontal: spacing.md,
              backgroundColor: color.surface, borderRadius: radius.pill, borderWidth: 1, borderColor: color.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <View style={{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: color.textMuted, marginRight: spacing.sm }} />
              <Text variant="caption" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
                {t('assistant.freeQuestionAvailable')}
              </Text>
            </View>
            <Pressable accessibilityRole="button"
              onPress={() => setBuySheetVisible(true)}
              style={{ backgroundColor: 'transparent', borderWidth: 1, borderColor: color.accentBorder, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 14, marginLeft: spacing.sm }}
            >
              <Text variant="caption" weight="semibold" style={{ color: color.highlight }}>{t('assistant.buyQuestions')}</Text>
            </Pressable>
          </View>
        )}

        {questionBalance && !questionBalance.freeQuestionAvailable && (
          <View style={styles.balanceCard}>
            <View style={{ flex: 1 }}>
              {questionBalance.subscriptionPeriodEnd && (
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {t('assistant.subscriptionQuestionsRemaining', { count: questionBalance.subscriptionRemaining })}
                </Text>
              )}
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {t('assistant.purchasedQuestionsRemaining', { count: questionBalance.purchasedBalance })}
              </Text>
              {questionBalance.subscriptionPeriodEnd && (
                <Text variant="caption" tone="muted" numberOfLines={1} style={{ marginTop: 2 }}>
                  {t('assistant.renewsOn', { date: formatLongDate(new Date(questionBalance.subscriptionPeriodEnd)) })}
                </Text>
              )}
            </View>
            <Pressable accessibilityRole="button"
              onPress={() => setBuySheetVisible(true)}
              style={{ backgroundColor: 'transparent', borderWidth: 1, borderColor: color.accentBorder, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 14, marginLeft: spacing.sm }}
            >
              <Text variant="caption" weight="semibold" style={{ color: color.highlight }}>{t('assistant.buyQuestions')}</Text>
            </Pressable>
          </View>
        )}

        <View
          style={{
            flexDirection: 'row', alignItems: 'center',
            backgroundColor: color.surface, borderRadius: radius.pill,
            borderWidth: 1, borderColor: color.border,
            paddingLeft: spacing.md, paddingRight: 6, paddingVertical: 6,
            shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2,
          }}
        >
          <TextInput
            value={input}
            onChangeText={setInput}
            onFocus={() => { if (!hasQuestionsLeft) setBuySheetVisible(true); }}
            placeholder={t('ui.AssistantChatScreen.askAboutYourReading')} accessibilityLabel={t('ui.AssistantChatScreen.askAboutYourReading')}
            placeholderTextColor={color.textMuted}
            multiline
            style={{ flex: 1, color: color.textPrimary, maxHeight: 100, paddingVertical: 4 }}
            onSubmitEditing={() => send(input)}
          />
          <Pressable accessibilityRole="button" accessibilityLabel={t('a11y.send')} onPress={() => send(input)} disabled={!input.trim()}>
            <LinearGradient
              colors={input.trim() ? [color.primary, color.primaryDeep] : [color.surfaceHover, color.surfaceHover]}
              style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}
            >
              <Send size={16} color={input.trim() ? color.onPrimary : color.textMuted} />
            </LinearGradient>
          </Pressable>
        </View>
      </PageContainer>

      <BuyQuestionsSheet
        visible={buySheetVisible}
        onClose={() => setBuySheetVisible(false)}
        onPurchased={handlePurchased}
        onFullAccessGranted={handleFullAccessGranted}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  onlineDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: color.success,
    borderWidth: 1.5,
    borderColor: color.bg,
  },
  welcomeOrb: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: color.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
  },
});
