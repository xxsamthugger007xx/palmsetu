'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  API_URL, ApiError, assistant, identity, profile, questions, streamAssistant,
  type Balance, type ConversationSummary,
} from '@/lib/api';
import { useSession } from '@/lib/session';
import { CHAT, QUESTION_MAX_CHARS } from '@/lib/content';
import { IMAGES } from '@/lib/images';
import { Spinner } from '@/components/ui/Dialog';
import { ArrowUpIcon, BookIcon, MenuIcon, SparkleIcon } from '@/components/ui/Icons';
import { AuthDialog } from './AuthDialog';
import { BirthDetailsDialog } from './BirthDetailsDialog';
import { BuyQuestionsDialog } from './BuyQuestionsDialog';
import { BUY_QUESTIONS_EVENT } from './BuyQuestionsButton';
import { Message, type Msg } from './Message';
import { Sidebar, type Mode } from './Sidebar';
import { ZodiacRing } from './ZodiacRing';
import { Panel, isPanel, type PanelId } from './Panels';

const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

const COLLAPSE_KEY = 'palmsetu.sidebarCollapsed';

/**
 * Palm Setu web app shell: sidebar + AI Astrologer chat. All data comes from
 * the real backend (see lib/api.ts); nothing here is simulated.
 */
export function ChatApp() {
  const { token, account, ready, expire, signOut } = useSession();

  // Current view: the chat, or a sidebar panel addressed by the URL hash.
  const [view, setView] = useState<PanelId | null>(null);

  // Layout
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  // Chat
  const [mode, setMode] = useState<Mode>('chart');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Msg[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingConvo, setLoadingConvo] = useState(false);
  const [pending, setPending] = useState<string | null>(null);

  // Account data
  const [history, setHistory] = useState<ConversationSummary[] | null>(null);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [birthPlace, setBirthPlace] = useState<string | null>(null);
  const [profileCheckedFor, setProfileCheckedFor] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [askedBirth, setAskedBirth] = useState(false);

  // Dialogs
  const [authOpen, setAuthOpen] = useState(false);
  const [birthOpen, setBirthOpen] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);
  const [buyResume, setBuyResume] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const configured = Boolean(API_URL);
  const modeCfg = CHAT.modes.find((m) => m.id === mode)!;

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1');
    } catch {
      /* ignore */
    }
  }, []);
  const toggleCollapse = () =>
    setCollapsed((v) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, v ? '0' : '1');
      } catch {
        /* ignore */
      }
      return !v;
    });

  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1);
      setView(isPanel(h) ? h : null);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);

  /** Back to the chat view: clears the hash so Back/Forward move between chat and panels. */
  const showChat = useCallback(() => {
    if (window.location.hash) window.history.pushState(null, '', window.location.pathname + window.location.search);
    setView(null);
  }, []);

  // Close the mobile drawer with Escape.
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  // ---------- Account data ----------
  const loadHistory = useCallback(() => {
    if (!token) return setHistory(null);
    assistant
      .conversations(token)
      .then((r) => setHistory(r.items.slice(0, 30)))
      .catch((e: ApiError) => {
        if (e.status === 401) expire();
        setHistory([]);
      });
  }, [token, expire]);

  const loadBalance = useCallback(() => {
    if (!token) return setBalance(null);
    questions.balance(token).then(setBalance).catch(() => setBalance(null));
  }, [token]);

  const loadProfile = useCallback(() => {
    if (!token) {
      setHasProfile(null);
      setBirthPlace(null);
      setDisplayName(null);
      return;
    }
    identity
      .get(token)
      .then((i) => setDisplayName(i.name?.trim() || null))
      .catch(() => setDisplayName(null));
    setProfileLoading(true);
    profile
      .get(token)
      .then((p) => {
        setHasProfile(true);
        setBirthPlace(p.birthPlace ?? null);
        setProfileLoading(false);
        setProfileCheckedFor(token);
      })
      .catch((e: ApiError) => {
        if (e.status === 401) expire();
        setHasProfile(e.status === 404 ? false : null);
        setProfileLoading(false);
        setProfileCheckedFor(token);
      });
  }, [token, expire]);

  useEffect(() => {
    loadProfile();
    loadHistory();
    loadBalance();
  }, [loadProfile, loadHistory, loadBalance]);

  const questionsLeft = balance
    ? (balance.freeQuestionAvailable ? 1 : 0) + balance.subscriptionRemaining + balance.purchasedBalance
    : null;

  // Keep the newest message in view.
  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // ---------- Sending ----------
  const updateAssistant = (id: string, patch: Partial<Extract<Msg, { role: 'assistant' }>>) =>
    setMessages((ms) => ms.map((m) => (m.id === id && m.role === 'assistant' ? { ...m, ...patch } : m)));

  const send = useCallback(
    async (question: string, opts: { retryId?: string } = {}) => {
      const q = question.trim().slice(0, QUESTION_MAX_CHARS);
      if (!q || busy) return;
      if (!token) {
        setPending(q);
        setAuthOpen(true);
        return;
      }
      const aId = opts.retryId ?? uid();
      if (opts.retryId) updateAssistant(aId, { text: '', error: null, stage: null, streaming: true });
      else
        setMessages((ms) => [
          ...ms,
          { id: uid(), role: 'user', text: q },
          { id: aId, role: 'assistant', text: '', stage: null, streaming: true, premiumCard: null, followUps: [], error: null, retryOf: q },
        ]);
      setInput('');
      setBusy(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let received = '';
      try {
        const done = await streamAssistant(
          token,
          // Palm Setu on the web is an astrology site: unclear questions are read as astrology questions.
          { conversationId, message: q, idempotencyKey: uid(), screenContext: 'astrology' },
          {
            onStage: (label) => updateAssistant(aId, { stage: label }),
            onChunk: (text) => {
              received += text;
              updateAssistant(aId, { text: received, stage: null });
            },
          },
          ctrl.signal,
        );
        setConversationId(done.conversationId);
        updateAssistant(aId, {
          text: received || done.reply,
          stage: null,
          streaming: false,
          premiumCard: done.premiumCard,
          followUps: (done.suggestedFollowUps ?? []).slice(0, 3),
        });
        loadHistory();
        loadBalance();
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          updateAssistant(aId, { streaming: false, stage: null, error: received ? null : 'Stopped.' });
        } else {
          const e = err as ApiError;
          if (e.status === 401) {
            expire();
            setMessages((ms) => ms.filter((m) => m.id !== aId));
            setPending(q);
            setAuthOpen(true);
          } else if (e.status === 402) {
            setMessages((ms) => [...ms.filter((m) => m.id !== aId), { id: uid(), role: 'limit' }]);
            loadBalance();
          } else {
            updateAssistant(aId, { streaming: false, stage: null, error: e.message });
          }
        }
      } finally {
        setBusy(false);
        abortRef.current = null;
      }
    },
    [busy, token, conversationId, expire, loadHistory, loadBalance],
  );

  // Send the question typed before signing in; offer birth details first so
  // the answer comes from the visitor's own chart.
  useEffect(() => {
    if (!token || !pending || busy || authOpen || birthOpen || profileLoading || profileCheckedFor !== token) return;
    if (hasProfile === false && !askedBirth) {
      setAskedBirth(true);
      setBirthOpen(true);
      return;
    }
    const q = pending;
    setPending(null);
    void send(q);
  }, [token, pending, busy, authOpen, birthOpen, profileLoading, profileCheckedFor, hasProfile, askedBirth, send]);

  const newChat = () => {
    showChat();
    abortRef.current?.abort();
    setMessages([]);
    setConversationId(null);
    setInput('');
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const openConversation = async (id: string) => {
    if (!token || busy) return;
    showChat();
    setLoadingConvo(true);
    try {
      const c = await assistant.conversation(token, id);
      setConversationId(c.id);
      setMessages(
        c.messages.map((m, i) =>
          m.role === 'user'
            ? { id: `${c.id}-${i}`, role: 'user', text: m.content }
            : { id: `${c.id}-${i}`, role: 'assistant', text: m.content, stage: null, streaming: false, premiumCard: m.premiumCard ?? null, followUps: [], error: null },
        ),
      );
    } catch (e) {
      if ((e as ApiError).status === 401) expire();
    } finally {
      setLoadingConvo(false);
    }
  };

  const chooseMode = (m: Mode) => {
    showChat();
    setMode(m);
    if (messages.length) newChat();
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const openBuy = () => setBuyOpen(true);
  useEffect(() => {
    const open = () => setBuyOpen(true);
    window.addEventListener(BUY_QUESTIONS_EVENT, open);
    return () => window.removeEventListener(BUY_QUESTIONS_EVENT, open);
  }, []);
  const hasThread = messages.length > 0;

  const askFromPanel = (q: string) => {
    showChat();
    setMode('chart');
    void send(q);
  };

  const sidebarProps = {
    view,
    mode,
    onMode: chooseMode,
    onNewChat: newChat,
    history,
    activeId: conversationId,
    onOpenConversation: (id: string) => void openConversation(id),
    email: account?.email ?? null,
    name: displayName,
    birthPlace,
    onLogin: () => setAuthOpen(true),
    onBirth: () => setBirthOpen(true),
    onSignOut: () => {
      newChat();
      void signOut();
    },
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-bg print:block print:h-auto print:overflow-visible">
      {/* Desktop sidebar */}
      <aside
        aria-label="Sidebar"
        className={`hidden shrink-0 border-r border-border-subtle bg-[#0B1020] transition-[width] duration-200 motion-reduce:transition-none print:!hidden lg:block ${
          collapsed ? 'w-[84px]' : 'w-[300px]'
        }`}
      >
        <Sidebar {...sidebarProps} collapsed={collapsed} onToggleCollapse={toggleCollapse} />
      </aside>

      {/* Mobile drawer */}
      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-[rgba(8,12,24,0.76)]" onClick={() => setDrawer(false)} />
          <aside aria-label="Sidebar" className="absolute inset-y-0 left-0 w-[86%] max-w-[320px] border-r border-border-subtle bg-[#0B1020] shadow-2xl">
            <Sidebar {...sidebarProps} collapsed={false} onToggleCollapse={() => undefined} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      ) : null}

      {/* Main */}
      <main id="main" className="relative flex min-w-0 flex-1 flex-col">
        {/* Background instrument */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-1/2 top-1/2 h-[900px] w-[1100px] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgba(106,90,240,0.20),rgba(38,150,160,0.06)_60%,transparent)]" />
          <ZodiacRing className="absolute left-1/2 top-1/2 w-[760px] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-60 sm:w-[980px]" />
        </div>

        {/* Mobile top bar */}
        <div className="relative z-10 flex h-14 items-center justify-between border-b border-border-subtle bg-bg/80 px-3 backdrop-blur-md print:hidden lg:hidden">
          <button type="button" onClick={() => setDrawer(true)} aria-label="Open menu" className="flex h-10 w-10 items-center justify-center rounded-md text-text-primary hover:bg-surface-elevated">
            <MenuIcon />
          </button>
          <Link href="/" className="flex items-center gap-2">
            <Image src={IMAGES.icon} alt="" width={28} height={28} className="h-7 w-7 rounded-md" />
            <span className="font-display text-[18px] text-text-primary">Palm Setu</span>
          </Link>
          {account ? (
            <button type="button" onClick={newChat} className="rounded-pill px-3 py-1.5 text-caption font-medium text-brand-accent hover:bg-surface-elevated">
              New
            </button>
          ) : (
            <button type="button" onClick={() => setAuthOpen(true)} className="rounded-pill px-3 py-1.5 text-caption font-medium text-brand-accent hover:bg-surface-elevated">
              Log in
            </button>
          )}
        </div>

        {view ? (
          <div className="relative z-10 min-h-0 flex-1 overflow-y-auto bg-bg/70 print:overflow-visible">
            <div className="sticky top-0 z-20 flex items-center gap-3 border-b border-border-subtle bg-bg/85 px-4 py-2.5 backdrop-blur-md print:hidden sm:px-6">
              <button type="button" onClick={showChat} className="inline-flex items-center gap-2 rounded-pill px-3 py-1.5 text-small font-medium text-brand-accent hover:bg-surface-elevated">
                <span aria-hidden="true">&larr;</span> Back to questions
              </button>
            </div>
            <Panel id={view} onAsk={askFromPanel} />
          </div>
        ) : (
        <div className={`relative z-10 flex min-h-0 flex-1 flex-col ${hasThread ? '' : 'justify-center'}`}>
          {hasThread || loadingConvo ? (
            <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
              <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6">
                {loadingConvo ? (
                  <p className="flex items-center gap-2 text-small text-text-muted">
                    <Spinner /> Loading conversation...
                  </p>
                ) : (
                  messages.map((m) => (
                    <Message key={m.id} m={m} onFollowUp={(q) => void send(q)} onRetry={(id, q) => void send(q, { retryId: id })} onBuy={openBuy} />
                  ))
                )}
              </div>
            </div>
          ) : (
            <h1 className="px-4 text-center font-display text-[34px] leading-[40px] text-text-primary sm:text-[48px] sm:leading-[56px]">
              {CHAT.heading}
            </h1>
          )}

          {/* Composer */}
          <div className={`mx-auto w-full max-w-3xl px-4 sm:px-6 ${hasThread ? 'pb-4 pt-2' : 'mt-8'}`}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="rounded-xl border border-border bg-surface/85 p-3 shadow-[0_30px_90px_-40px_rgba(106,90,240,0.7)] backdrop-blur-md transition-colors focus-within:border-brand-accentBorder sm:p-4"
            >
              <label htmlFor="ask-input" className="sr-only">
                Your question
              </label>
              <textarea
                id="ask-input"
                ref={inputRef}
                rows={hasThread ? 2 : 3}
                maxLength={QUESTION_MAX_CHARS}
                aria-describedby="ask-count"
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, QUESTION_MAX_CHARS))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                placeholder={hasThread ? 'Ask a follow-up...' : modeCfg.placeholder}
                disabled={!configured}
                className="block w-full resize-none bg-transparent px-2 py-1.5 text-[17px] leading-[26px] text-text-primary placeholder:text-text-muted focus:outline-none disabled:opacity-50 sm:text-[18px] sm:leading-[28px]"
              />
              <div className="mt-3 flex items-center justify-between gap-2 sm:gap-3">
                <div role="group" aria-label="Question type" className="flex rounded-pill border border-border p-0.5">
                  {CHAT.modes.map((m) => {
                    const Icon = m.id === 'chart' ? SparkleIcon : BookIcon;
                    const active = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => chooseMode(m.id)}
                        className={`flex h-9 items-center gap-1 whitespace-nowrap rounded-pill px-2.5 text-small font-medium transition-colors sm:gap-1.5 sm:px-4 ${
                          active ? (m.id === 'chart' ? 'bg-cta text-white' : 'bg-brand-goldMuted text-brand-gold') : 'text-text-secondary hover:text-text-primary'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    id="ask-count"
                    aria-live="polite"
                    className={`flex h-9 items-center whitespace-nowrap rounded-pill border px-2 font-mono text-[11px] tabular-nums tracking-[0.04em] sm:tracking-[0.08em] sm:px-3 ${
                      input.length >= QUESTION_MAX_CHARS ? 'border-status-danger/60 text-status-danger' : 'border-border text-text-muted'
                    }`}
                  >
                    <span className="sr-only">Characters used: </span>
                    {input.length} / {QUESTION_MAX_CHARS}
                  </span>
                  <button
                    type="button"
                    onClick={openBuy}
                    className="hidden h-9 items-center rounded-pill border border-brand-accentBorder px-3.5 text-[11px] font-medium uppercase tracking-[0.14em] text-brand-highlight transition-colors hover:bg-brand-accentMuted sm:flex"
                  >
                    {questionsLeft !== null ? `${questionsLeft} left · Buy` : 'Buy questions'}
                  </button>
                  {busy ? (
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      aria-label="Stop"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-text-primary hover:bg-surface-elevated"
                    >
                      <span className="h-3 w-3 rounded-sm bg-current" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim() || !configured}
                      aria-label="Ask"
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-cta text-white shadow-[0_8px_24px_-8px_rgba(178,63,158,0.8)] transition-[filter,opacity] hover:brightness-110 disabled:opacity-40"
                    >
                      <ArrowUpIcon className="h-5 w-5" />
                    </button>
                  )}
                </div>
              </div>
            </form>

            {/* Suggestions */}
            {!hasThread && !loadingConvo ? (
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {modeCfg.suggestions.map((q) => (
                  <li key={q}>
                    <button
                      type="button"
                      disabled={!configured}
                      onClick={() => void send(q)}
                      className={`group h-full w-full rounded-lg border border-border bg-surface/70 px-5 py-4 text-left font-display text-[17px] leading-[24px] text-text-primary backdrop-blur-sm transition-colors disabled:opacity-50 ${
                        mode === 'chart' ? 'hover:border-brand-accentBorder' : 'hover:border-brand-goldBorder'
                      } hover:bg-surface-elevated`}
                    >
                      <span className={`mb-2 block h-0.5 w-8 rounded-pill ${mode === 'chart' ? 'bg-brand-accent/60' : 'bg-brand-gold/60'}`} aria-hidden="true" />
                      {q}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            {/* Status */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-caption text-text-muted">
              {!configured ? (
                <span>The AI Astrologer is available in the Palm Setu app. Web chat is being connected.</span>
              ) : !ready ? null : !account ? (
                <span>
                  Your first question is free with a Palm Setu account.{' '}
                  <button type="button" onClick={() => setAuthOpen(true)} className="font-medium text-brand-accent hover:text-brand-highlight">
                    Log in
                  </button>
                </span>
              ) : hasProfile === false ? (
                <button type="button" onClick={() => setBirthOpen(true)} className="font-medium text-brand-gold hover:brightness-110">
                  Add birth details for answers from your own chart
                </button>
              ) : hasProfile ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-status-success" aria-hidden="true" />
                  Answers use your chart{birthPlace ? ` · ${birthPlace}` : ''}
                </span>
              ) : null}
              <button type="button" onClick={openBuy} className="font-medium text-brand-highlight hover:brightness-110 sm:hidden">
                {questionsLeft !== null ? `${questionsLeft} questions left · Buy` : 'Buy questions'}
              </button>
              <span>{CHAT.disclaimer}</span>
            </div>
          </div>
        </div>
        )}
      </main>

      <AuthDialog
        open={authOpen}
        onProfileSaved={loadProfile}
        onClose={(signedIn) => {
          setAuthOpen(false);
          if (!signedIn) setPending(null);
          // Came from "Continue" in Buy questions: go back to it.
          if (buyResume) {
            if (!signedIn) setBuyResume(null);
            setBuyOpen(true);
          }
        }}
      />
      <BirthDetailsDialog open={birthOpen} onClose={() => setBirthOpen(false)} onSaved={loadProfile} forQuestion={pending} />
      <BuyQuestionsDialog
        open={buyOpen}
        onClose={() => setBuyOpen(false)}
        onPurchased={(b) => setBalance(b)}
        onNeedLogin={(id) => {
          setBuyOpen(false);
          setBuyResume(id);
          setAuthOpen(true);
        }}
        resumePack={buyResume}
        onResumed={() => setBuyResume(null)}
      />
    </div>
  );
}
