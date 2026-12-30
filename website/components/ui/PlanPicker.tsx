'use client';

import { useState } from 'react';
import { DEFAULT_PLAN, PLANS, type PlanId } from '@/lib/content';

const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const monthly = PLANS.find((p) => p.id === 'monthly')!;

/** Billing-period selector for the Premium card. Native radios, so it is keyboard and screen-reader friendly. */
export function PlanPicker() {
  const [selected, setSelected] = useState<PlanId>(DEFAULT_PLAN);
  const plan = PLANS.find((p) => p.id === selected)!;
  const perMonth = Math.round(plan.price / plan.months);
  const savings = Math.round((1 - plan.price / (monthly.price * plan.months)) * 100);
  const periodLabel = plan.months === 1 ? 'month' : plan.months === 12 ? 'year' : '3 months';

  return (
    <div>
      <fieldset>
        <legend className="sr-only">Billing period</legend>
        <div className="grid grid-cols-3 gap-1 rounded-pill border border-border bg-bg/50 p-1">
          {PLANS.map((p) => (
            <label key={p.id} className="relative cursor-pointer">
              <input
                type="radio"
                name="plan"
                value={p.id}
                checked={selected === p.id}
                onChange={() => setSelected(p.id)}
                className="peer sr-only"
              />
              <span className="flex h-9 items-center justify-center rounded-pill text-caption font-medium text-text-secondary transition-colors peer-checked:bg-surface-hover peer-checked:text-text-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-brand-accent">
                {p.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="mt-6" aria-live="polite">
        <div className="flex items-end gap-2">
          <span className="font-display text-[40px] leading-none text-text-primary">{inr(plan.price)}</span>
          <span className="pb-1 text-small text-text-secondary">/ {periodLabel}</span>
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-text-secondary">
          {plan.months > 1 ? <span>{inr(perMonth)} / month equivalent</span> : <span>Billed monthly, cancel anytime</span>}
          {savings > 0 ? (
            <span className="rounded-pill bg-status-success/15 px-2 py-0.5 font-medium text-status-success">Save {savings}%</span>
          ) : null}
          {plan.badge ? (
            <span className="rounded-pill bg-brand-goldMuted px-2 py-0.5 font-medium text-brand-gold">{plan.badge}</span>
          ) : null}
        </p>
        <p className="mt-2 text-caption text-text-muted">
          Includes {plan.astrologerQuestions} AI Astrologer questions per billing period.
        </p>
      </div>
    </div>
  );
}
