'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ConversationSummary } from '@/lib/api';
import { CHAT } from '@/lib/content';
import { IMAGES } from '@/lib/images';
import {
  BookIcon, CalculatorIcon, CardsIcon, ChatIcon, DocIcon, DownloadIcon, HandIcon, HeartsIcon, LoginIcon, NewsIcon, PlusIcon, RupeeIcon, SidebarIcon, SparkleIcon, SunIcon, WheelIcon,
} from '@/components/ui/Icons';

const NAV_ICONS = {
  hand: HandIcon, cards: CardsIcon, wheel: WheelIcon, hearts: HeartsIcon, doc: DocIcon, rupee: RupeeIcon, download: DownloadIcon,
  chat: ChatIcon, calc: CalculatorIcon, sun: SunIcon, book: BookIcon, news: NewsIcon,
} as const;

/** Which sidebar item a view belongs to (sub-pages highlight their section). */
function sectionOf(view: string | null): string | null {
  if (!view) return null;
  if (view.startsWith('calc-')) return 'calculators';
  if (view.startsWith('horoscope-')) return 'horoscopes';
  if (view.startsWith('learn-')) return 'library';
  if (view.startsWith('report-')) return 'reports';
  if (view.startsWith('blog-') || view.startsWith('calendar-')) return 'blog';
  return view;
}

type NavItem = { label: string; href: string; icon: keyof typeof NAV_ICONS };

function NavGroup({ label, items, collapsible, ...p }: { label: string; items: readonly NavItem[]; collapsible?: boolean } & Props) {
  const c = p.collapsed;
  const current = sectionOf(p.view);
  const list = (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const Icon = NAV_ICONS[item.icon];
        const active = current === item.href.slice(1);
        return (
          <li key={item.href}>
            <a
              href={item.href}
              title={c ? item.label : undefined}
              onClick={p.onNavigate}
              aria-current={active ? 'page' : undefined}
              className={`group flex items-center gap-3 rounded-lg px-2 py-1.5 text-[15px] transition-colors hover:bg-surface-elevated/70 hover:text-text-primary ${
                active ? 'bg-surface-elevated text-text-primary' : 'text-text-secondary'
              } ${c ? 'justify-center' : ''}`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-surface-elevated/60 group-hover:text-brand-highlight ${
                  active ? 'border-brand-accentBorder text-brand-highlight' : 'border-border-subtle text-text-secondary'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              {!c ? item.label : <span className="sr-only">{item.label}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
  const heading = 'px-2 pb-2 text-[11px] font-medium uppercase tracking-[0.16em] text-text-muted';
  if (collapsible && !c) {
    const open = items.some((i) => current === i.href.slice(1));
    return (
      <nav aria-label={label} className="mt-3 px-3">
        <details open={open || undefined} className="group/d">
          <summary className={`${heading} flex cursor-pointer list-none items-center justify-between rounded-md py-1 hover:text-text-secondary [&::-webkit-details-marker]:hidden`}>
            {label}
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 transition-transform group-open/d:rotate-180" aria-hidden="true">
              <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          {list}
        </details>
      </nav>
    );
  }
  return (
    <nav aria-label={label} className="mt-1 px-3">
      {!c ? <p className={heading}>{label}</p> : null}
      {list}
    </nav>
  );
}

export type Mode = (typeof CHAT.modes)[number]['id'];

type Props = {
  view: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mode: Mode;
  onMode: (m: Mode) => void;
  onNewChat: () => void;
  history: ConversationSummary[] | null;
  activeId: string | null;
  onOpenConversation: (id: string) => void;
  email: string | null;
  /** Name from the account's identity record; the email is never shown. */
  name: string | null;
  birthPlace: string | null;
  onLogin: () => void;
  onBirth: () => void;
  onSignOut: () => void;
  /** Mobile drawer: render full width and close after navigation. */
  onNavigate?: () => void;
};

export function Sidebar(p: Props) {
  const c = p.collapsed;
  const nav = (fn: () => void) => () => {
    fn();
    p.onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className={`flex items-center gap-3 px-4 pb-4 pt-5 ${c ? 'flex-col' : 'justify-between'}`}>
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="Palm Setu home">
          <Image src={IMAGES.icon} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl" priority />
          {!c ? <span className="truncate font-display text-[22px] leading-none text-text-primary">Palm Setu</span> : null}
        </Link>
        <button
          type="button"
          onClick={p.onToggleCollapse}
          aria-label={c ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden h-9 w-9 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-elevated hover:text-text-primary lg:flex"
        >
          <SidebarIcon className={`h-5 w-5 transition-transform ${c ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Modes */}
      <div className="space-y-2.5 px-3">
        {CHAT.modes.map((m) => {
          const active = !p.view && p.mode === m.id;
          const Icon = m.id === 'chart' ? SparkleIcon : BookIcon;
          const tone =
            m.id === 'chart'
              ? active
                ? 'border-brand-accentBorder bg-brand-accentMuted text-text-primary'
                : 'border-border text-text-secondary hover:border-brand-accentBorder hover:text-text-primary'
              : active
                ? 'border-brand-goldBorder bg-brand-goldMuted text-brand-gold'
                : 'border-border text-text-secondary hover:border-brand-goldBorder hover:text-brand-gold';
          return (
            <button
              key={m.id}
              type="button"
              onClick={nav(() => p.onMode(m.id))}
              aria-pressed={active}
              title={c ? m.sidebarLabel : undefined}
              className={`flex h-12 w-full items-center gap-3 rounded-lg border px-3.5 text-[15px] font-medium transition-colors ${tone} ${c ? 'justify-center px-0' : ''}`}
            >
              <Icon className="h-5 w-5" />
              {!c ? <span className="truncate">{m.sidebarLabel}</span> : <span className="sr-only">{m.sidebarLabel}</span>}
            </button>
          );
        })}
      </div>

      {/* Explore + product links (scrolls with history on short screens) */}
      <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
        <NavGroup label="Explore" items={CHAT.explore} {...p} />
        <NavGroup label="Palm Setu" items={CHAT.product} {...p} collapsible />
        {/* History */}
        <div className="mt-4 flex flex-col border-t border-border-subtle pt-4">
        {!c ? (
          <div className="flex items-center justify-between px-5 pb-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-text-muted">Your questions</p>
            <button
              type="button"
              onClick={nav(p.onNewChat)}
              className="flex items-center gap-1 rounded-pill px-2 py-1 text-caption font-medium text-brand-accent hover:bg-surface-elevated"
            >
              <PlusIcon className="h-3.5 w-3.5" /> New
            </button>
          </div>
        ) : (
          <button type="button" onClick={nav(p.onNewChat)} aria-label="New question" title="New question" className="mx-auto flex h-9 w-9 items-center justify-center rounded-md text-brand-accent hover:bg-surface-elevated">
            <PlusIcon className="h-5 w-5" />
          </button>
        )}
        {!c ? (
          <div className="px-3 pb-3">
            {!p.email ? (
              <p className="px-2 py-2 text-small text-text-muted">Sign in and your questions and answers will appear here.</p>
            ) : p.history === null ? (
              <p className="px-2 py-2 text-small text-text-muted">Loading...</p>
            ) : p.history.length === 0 ? (
              <p className="px-2 py-2 text-small text-text-muted">Your questions will appear here.</p>
            ) : (
              <ul className="space-y-0.5">
                {p.history.map((h) => (
                  <li key={h.id}>
                    <button
                      type="button"
                      onClick={nav(() => p.onOpenConversation(h.id))}
                      aria-current={p.activeId === h.id ? 'true' : undefined}
                      className={`w-full truncate rounded-md px-2.5 py-2 text-left text-small transition-colors ${
                        p.activeId === h.id ? 'bg-surface-elevated text-text-primary' : 'text-text-secondary hover:bg-surface-elevated/60 hover:text-text-primary'
                      }`}
                    >
                      {h.lastMessage?.split('\n')[0] || 'Conversation'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
        </div>
      </div>

      {/* Account */}
      <div className="border-t border-border-subtle p-3">
        {p.email ? (
          <div className={`flex items-center gap-3 ${c ? 'justify-center' : ''}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand-accentBorder bg-brand-accentMuted font-medium uppercase text-brand-highlight" aria-hidden="true">
              {(p.name || 'P')[0]}
            </span>
            {!c ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-small text-text-primary">{p.name || 'Your account'}</p>
                <p className="truncate text-caption text-text-muted">
                  <button type="button" onClick={nav(p.onBirth)} className="hover:text-text-secondary">
                    {p.birthPlace ? `Chart: ${p.birthPlace}` : 'Add birth details'}
                  </button>
                  {' · '}
                  <button type="button" onClick={p.onSignOut} className="hover:text-text-secondary">
                    Sign out
                  </button>
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <button
            type="button"
            onClick={nav(p.onLogin)}
            title={c ? 'Log in' : undefined}
            className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-surface-elevated/70 ${c ? 'justify-center' : ''}`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-text-secondary">
              <LoginIcon className="h-[18px] w-[18px]" />
            </span>
            {!c ? (
              <span>
                <span className="block text-[15px] text-text-primary">Log in</span>
                <span className="block text-[11px] uppercase tracking-[0.16em] text-text-muted">Save your chart</span>
              </span>
            ) : (
              <span className="sr-only">Log in</span>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
