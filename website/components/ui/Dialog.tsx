'use client';

import { useEffect, useId, useRef } from 'react';

/**
 * Modal built on the native <dialog> element: focus trapping, Escape to close
 * and inert background come from the browser.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  size = 'md',
  footer,
  eyebrow,
  onBack,
  aside,
  top,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** 'lg' fits a row of cards, such as the question packs. */
  size?: 'md' | 'lg' | 'xl';
  /** Optional band under the body for the main action. */
  footer?: React.ReactNode;
  /** Small label above the title, e.g. "Step 2 of 2". */
  eyebrow?: React.ReactNode;
  /** Side panel shown to the left of the content on wider screens. */
  aside?: React.ReactNode;
  /** Full-width row above the title, such as a step progress bar. */
  top?: React.ReactNode;
  /** Shows a back arrow before the title. */
  onBack?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      // Only user dismissals report onClose: Escape (cancel), the close button and
      // backdrop clicks. Programmatic close() after success must not count.
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // backdrop click
      }}
      aria-labelledby={titleId}
      className={`w-[calc(100%-32px)] ${size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-3xl' : 'max-w-md'} rounded-xl border border-border bg-surface-elevated p-0 text-text-secondary shadow-2xl backdrop:bg-[rgba(8,12,24,0.76)] backdrop:backdrop-blur-sm`}
    >
      <div className={aside ? 'md:flex' : undefined}>
      {aside ? <aside className="hidden w-[300px] shrink-0 border-r border-border md:block">{aside}</aside> : null}
      <div className={`relative p-6 sm:p-7 ${aside ? 'flex-1 md:p-9' : ''}`}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        {top ? <div className="mb-6 pr-12 font-mono text-[11px] uppercase tracking-[0.22em] text-text-muted">{top}</div> : null}
        <div className="flex items-center gap-4 pr-10">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
            >
              <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
                <path d="M12 5l-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          ) : null}
          <div className="min-w-0">
            {eyebrow ? <div className="mb-1 font-mono text-[11px] uppercase tracking-[0.22em] text-text-muted">{eyebrow}</div> : null}
        <h2 id={titleId} className={`font-display text-text-primary ${size !== 'md' ? 'text-[28px] leading-[34px] sm:text-[36px] sm:leading-[42px]' : 'text-title'}`}>
          {title}
        </h2>
          </div>
        </div>
        {description ? <p className="mt-2 text-small text-text-secondary">{description}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
      </div>
      {footer ? <div className="sticky bottom-0 border-t border-border bg-[#1F2547] px-6 py-4 sm:px-7 sm:py-5">{footer}</div> : null}
    </dialog>
  );
}

export const inputCls =
  'h-12 w-full rounded-lg border border-border bg-bg/60 px-4 text-body text-text-primary placeholder:text-text-muted transition-colors focus:border-brand-accentBorder focus:outline-none focus:ring-2 focus:ring-brand-accent/30';

export const labelCls = 'mb-1.5 block text-caption font-medium text-text-secondary';

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-status-danger/40 bg-status-danger/10 px-3 py-2 text-small text-[#F0A8A3]">
      {message}
    </p>
  );
}

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`animate-spin motion-reduce:animate-none ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 00-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
