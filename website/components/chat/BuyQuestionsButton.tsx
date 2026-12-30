'use client';

/** Opens the Buy questions dialog owned by ChatApp, from anywhere on the page. */
export const BUY_QUESTIONS_EVENT = 'palmsetu:buy-questions';

export function BuyQuestionsButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(BUY_QUESTIONS_EVENT))}
      className="flex h-11 items-center justify-center rounded-pill bg-cta px-6 text-small font-medium text-white transition-[filter] hover:brightness-110"
    >
      {label}
    </button>
  );
}
