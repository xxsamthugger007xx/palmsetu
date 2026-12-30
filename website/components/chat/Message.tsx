'use client';

import type { PremiumCard } from '@/lib/api';
import { Spinner } from '@/components/ui/Dialog';
import { ArrowIcon, LockIcon } from '@/components/ui/Icons';
import { RichText } from './RichText';

export type Msg =
  | { id: string; role: 'user'; text: string }
  | {
      id: string;
      role: 'assistant';
      text: string;
      stage: string | null;
      streaming: boolean;
      premiumCard: PremiumCard | null;
      followUps: string[];
      error: string | null;
      retryOf?: string;
    }
  | { id: string; role: 'limit' };

export function Message({
  m,
  onFollowUp,
  onRetry,
  onBuy,
}: {
  m: Msg;
  onFollowUp: (q: string) => void;
  onRetry: (id: string, q: string) => void;
  onBuy: () => void;
}) {
  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap rounded-xl rounded-br-md bg-brand-accentMuted px-4 py-3 text-body text-text-primary">{m.text}</p>
      </div>
    );
  }

  if (m.role === 'limit') {
    return (
      <div className="rounded-lg border border-brand-goldBorder bg-[rgba(242,190,92,0.06)] p-5">
        <p className="flex items-center gap-2 font-medium text-brand-gold">
          <LockIcon /> You are out of questions
        </p>
        <p className="mt-2 text-small text-text-secondary">
          Buy a question pack here, or get questions every billing period with Premium in the Palm Setu app. Your account
          and chart are the same in both places.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={onBuy} className="inline-flex h-10 items-center rounded-pill bg-cta px-5 text-small font-medium text-white hover:brightness-110">
            Buy questions
          </button>
          <a href="#pricing" className="inline-flex h-10 items-center rounded-pill border border-border px-5 text-small font-medium text-text-primary hover:bg-surface-elevated">
            See Premium
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <span aria-hidden="true" className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-brand-accentBorder bg-brand-accentMuted text-brand-highlight">
        <svg viewBox="0 0 20 20" className="h-4 w-4">
          <path d="M10 2.5l1.6 4.4 4.4 1.6-4.4 1.6L10 14.5l-1.6-4.4L4 8.5l4.4-1.6z" fill="currentColor" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        {m.text ? (
          // Each paragraph of the reply is its own chat bubble, like an astrologer sending short messages.
          <div className="space-y-2">
            {m.text
              .split(/\n\s*\n/)
              .map((part) => part.trim())
              .filter(Boolean)
              .map((part, i) => (
                <div key={i} className="w-fit max-w-full rounded-xl rounded-tl-md border border-border-subtle bg-surface px-4 py-3">
                  <RichText text={part} />
                </div>
              ))}
          </div>
        ) : null}
        {m.streaming && !m.text ? (
          <p className="flex items-center gap-2 text-small text-text-muted">
            <Spinner className="h-3.5 w-3.5" /> {m.stage ?? 'Thinking...'}
          </p>
        ) : null}
        {m.error ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-small">
            <span className="text-[#F0A8A3]">{m.error}</span>
            {m.retryOf ? (
              <button type="button" onClick={() => onRetry(m.id, m.retryOf!)} className="font-medium text-brand-accent hover:text-brand-highlight">
                Try again
              </button>
            ) : null}
          </div>
        ) : null}
        {m.premiumCard ? (
          <div className="mt-4 rounded-lg border border-brand-goldBorder bg-[rgba(242,190,92,0.06)] p-4">
            <p className="font-medium text-brand-gold">{m.premiumCard.title}</p>
            <p className="mt-1 text-small text-text-secondary">{m.premiumCard.description}</p>
            <a href="#download" className="mt-3 inline-flex items-center gap-1.5 text-small font-medium text-text-primary hover:text-brand-gold">
              {m.premiumCard.ctaLabel} in the app <ArrowIcon className="h-3.5 w-3.5" />
            </a>
          </div>
        ) : null}
        {!m.streaming && m.followUps.length ? (
          <ul className="mt-4 flex flex-wrap gap-2">
            {m.followUps.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  onClick={() => onFollowUp(q)}
                  className="rounded-pill border border-border px-3 py-1.5 text-caption text-text-primary hover:border-brand-accentBorder hover:bg-surface-elevated"
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
