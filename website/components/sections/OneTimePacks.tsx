import { ALLOWANCE_NOTE, MATCH_PACKS, PLANS, QUESTION_PACKS, type OneTimePack } from '@/lib/content';
import { BuyQuestionsButton } from '@/components/chat/BuyQuestionsButton';

// One-time purchases shown under the subscription plans. Every derived number
// (per-unit price, discount %, which pack is best value) is computed from the
// prices in lib/content.ts so it can never drift from them.

const rupees = (n: number) => `₹${n.toLocaleString('en-IN', Number.isInteger(n) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const perUnit = (p: OneTimePack) => Math.round((p.price / p.count) * 100) / 100;
const discountPct = (p: OneTimePack) => (p.originalPrice && p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0);
const bestValueId = (packs: OneTimePack[]) => packs.reduce((best, p) => (perUnit(p) < perUnit(best) ? p : best)).id;

function Ribbon({ label }: { label: string }) {
  return (
    <span className="absolute -top-3 left-5 rounded-md bg-brand-gold px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-bg">
      {label}
    </span>
  );
}

function PriceLine({ p, size }: { p: OneTimePack; size: string }) {
  const pct = discountPct(p);
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
      <span className={`font-display leading-none text-text-primary ${size}`}>{rupees(p.price)}</span>
      {p.originalPrice && pct > 0 ? (
        <>
          <span className="text-small text-text-muted line-through">
            <span className="sr-only">was </span>
            {rupees(p.originalPrice)}
          </span>
          <span className="rounded-pill bg-status-success/15 px-2 py-0.5 text-caption font-medium text-status-success">{pct}% off</span>
        </>
      ) : null}
    </div>
  );
}

function SubHeading({ id, heading, body }: { id: string; heading: string; body: string }) {
  return (
    <div className="text-center">
      <h3 id={id} className="font-display text-[26px] leading-[32px] text-text-primary sm:text-[30px] sm:leading-[38px]">
        {heading}
      </h3>
      <p className="mx-auto mt-2 max-w-2xl text-small text-text-secondary">{body}</p>
    </div>
  );
}

export function QuestionPacks() {
  const best = bestValueId(QUESTION_PACKS.packs);
  return (
    <section aria-labelledby="question-packs-heading" className="mx-auto mt-20 max-w-5xl" data-reveal>
      <SubHeading id="question-packs-heading" heading={QUESTION_PACKS.heading} body={QUESTION_PACKS.body} />
      <ul className="mt-9 grid gap-4 pt-3 md:grid-cols-3">
        {QUESTION_PACKS.packs.map((p) => {
          const isBest = p.id === best;
          const ribbon = isBest ? 'Best value' : p.popular ? 'Popular' : null;
          return (
            <li
              key={p.id}
              className={`relative rounded-lg border p-6 ${isBest ? 'border-brand-goldBorder bg-[rgba(242,190,92,0.05)] shadow-[0_20px_60px_-30px_rgba(242,190,92,0.45)]' : 'border-border bg-surface'}`}
            >
              {ribbon ? <Ribbon label={ribbon} /> : null}
              <p className="pt-1 font-mono text-[12px] uppercase tracking-[0.24em] text-text-secondary">{p.name}</p>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-[44px] leading-none text-text-primary">{p.count}</span>
                <span className="text-small text-text-secondary">{QUESTION_PACKS.unit}s</span>
              </p>
              <div className="mt-4">
                <PriceLine p={p} size="text-[24px]" />
              </div>
              <p className="mt-1.5 text-caption text-text-muted">
                {rupees(perUnit(p))} per {QUESTION_PACKS.unit}
              </p>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 flex justify-center">
        <BuyQuestionsButton label={QUESTION_PACKS.cta} />
      </div>
    </section>
  );
}

export function MatchPacks() {
  const best = bestValueId(MATCH_PACKS.packs);
  return (
    <section aria-labelledby="match-packs-heading" className="mx-auto mt-20 max-w-5xl" data-reveal>
      <SubHeading id="match-packs-heading" heading={MATCH_PACKS.heading} body={MATCH_PACKS.body} />
      <ul className="mt-9 grid items-center gap-4 pt-3 md:grid-cols-3">
        {MATCH_PACKS.packs.map((p) => {
          const isBest = p.id === best;
          return (
            <li
              key={p.id}
              className={`relative flex flex-col rounded-xl border ${
                isBest
                  ? 'border-brand-goldBorder bg-surface-elevated p-7 shadow-[0_30px_80px_-30px_rgba(242,190,92,0.45)] md:py-9'
                  : 'border-border bg-surface p-6'
              }`}
            >
              {isBest ? <Ribbon label="Best value" /> : null}
              <p className="pt-1 font-mono text-[12px] uppercase tracking-[0.24em] text-text-secondary">{p.name}</p>
              <p className="mt-3 flex items-baseline gap-2">
                <span className={`font-display leading-none text-text-primary ${isBest ? 'text-[52px]' : 'text-[44px]'}`}>{p.count}</span>
                <span className="text-small text-text-secondary">
                  {p.count === 1 ? MATCH_PACKS.unit : `${MATCH_PACKS.unit}s`}
                </span>
              </p>
              <div className="mt-5">
                <PriceLine p={p} size="text-[26px]" />
              </div>
              {p.count > 1 ? (
                <p className="mt-1.5 text-caption text-text-muted">
                  {rupees(perUnit(p))} per {MATCH_PACKS.unit}
                </p>
              ) : null}
              <p className="mt-4 border-t border-border-subtle pt-4 text-small text-text-secondary">{MATCH_PACKS.description}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 text-center text-caption text-text-muted">{MATCH_PACKS.cta}.</p>
    </section>
  );
}

export function AllowanceNote() {
  return (
    <section aria-labelledby="allowance-heading" className="mx-auto mt-16 max-w-3xl rounded-xl border border-border bg-surface/60 p-5 sm:p-6" data-reveal>
      <h3 id="allowance-heading" className="text-small font-medium text-text-primary">
        {ALLOWANCE_NOTE.heading}
      </h3>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {PLANS.map((plan) => (
          <li key={plan.id} className="flex items-baseline justify-between gap-3 rounded-md bg-bg/40 px-3.5 py-2.5 text-small sm:block">
            <span className="text-text-secondary">{plan.label}</span>
            <span className="text-text-primary sm:mt-0.5 sm:block">
              <span className="font-display text-[20px]">{plan.astrologerQuestions}</span> questions
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-caption text-text-muted">{ALLOWANCE_NOTE.body}</p>
    </section>
  );
}
