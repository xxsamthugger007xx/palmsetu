'use client';

import { useId, useState } from 'react';

type Item = { q: string; a: string };

/** Keyboard-accessible disclosure list (WAI-ARIA accordion pattern). */
export function Accordion({ items }: { items: readonly Item[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const baseId = useId();

  return (
    <div className="divide-y divide-border-subtle rounded-xl border border-border bg-surface">
      {items.map((item, i) => {
        const isOpen = open === i;
        const btnId = `${baseId}-btn-${i}`;
        const panelId = `${baseId}-panel-${i}`;
        return (
          <div key={item.q}>
            <h3 className="text-body">
              <button
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-6 px-5 py-5 text-left font-medium text-text-primary transition-colors hover:bg-surface-elevated/50 sm:px-6"
              >
                <span>{item.q}</span>
                <svg
                  viewBox="0 0 20 20"
                  className={`h-5 w-5 shrink-0 text-brand-accent transition-transform duration-200 motion-reduce:transition-none ${
                    isOpen ? 'rotate-45' : ''
                  }`}
                  aria-hidden="true"
                >
                  <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={btnId}
              hidden={!isOpen}
              className="px-5 pb-6 text-body text-text-secondary sm:px-6"
            >
              {item.a}
            </div>
          </div>
        );
      })}
    </div>
  );
}
