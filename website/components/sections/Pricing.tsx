import { PRICING, type PlanRow } from '@/lib/content';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Button } from '@/components/ui/Button';
import { PlanPicker } from '@/components/ui/PlanPicker';
import { CheckIcon } from '@/components/ui/Icons';
import { AllowanceNote, MatchPacks, QuestionPacks } from './OneTimePacks';

function Cell({ value }: { value: PlanRow['free'] }) {
  if (value === true)
    return (
      <>
        <CheckIcon className="mx-auto h-5 w-5 text-status-success" />
        <span className="sr-only">Included</span>
      </>
    );
  if (value === false)
    return (
      <>
        <span aria-hidden="true" className="text-text-muted">
          -
        </span>
        <span className="sr-only">Not included</span>
      </>
    );
  return <>{value}</>;
}

export function Pricing() {
  return (
    <section id="pricing" aria-labelledby="pricing-heading" className="relative border-t border-border-subtle bg-surface/30 py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading id="pricing-heading" eyebrow={PRICING.eyebrow} heading={PRICING.heading} body={PRICING.body} />

        <div className="mx-auto mt-14 grid max-w-5xl items-stretch gap-5 md:grid-cols-[0.9fr_1.1fr]">
          {/* Free */}
          <div className="card flex flex-col p-7 sm:p-8" data-reveal>
            <h3 className="font-display text-title">{PRICING.free.name}</h3>
            <p className="mt-1 text-small text-text-secondary">{PRICING.free.summary}</p>
            <p className="mt-6 flex items-end gap-2">
              <span className="font-display text-[40px] leading-none text-text-primary">₹0</span>
              <span className="pb-1 text-small text-text-secondary">forever</span>
            </p>
            <ul className="mt-7 flex-1 space-y-3">
              {PRICING.free.items.map((item) => (
                <li key={item} className="flex gap-3 text-small text-text-primary">
                  <CheckIcon className="h-5 w-5 text-brand-accent" />
                  {item}
                </li>
              ))}
            </ul>
            <Button href="#download" variant="secondary" size="lg" className="mt-8 w-full">
              {PRICING.free.cta}
            </Button>
          </div>

          {/* Premium */}
          <div className="relative rounded-xl bg-[linear-gradient(160deg,rgba(242,190,92,0.55),rgba(106,90,240,0.45)_45%,rgba(178,63,158,0.35))] p-px shadow-[0_30px_80px_-30px_rgba(242,190,92,0.35)]" data-reveal>
            <div className="flex h-full flex-col rounded-[19px] bg-surface-elevated p-7 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-title">{PRICING.premium.name}</h3>
                <span className="rounded-pill border border-brand-goldBorder bg-brand-goldMuted px-3 py-1 text-caption font-medium text-brand-gold">
                  Most complete
                </span>
              </div>
              <p className="mt-1 text-small text-text-secondary">{PRICING.premium.summary}</p>

              <div className="mt-6">
                <PlanPicker />
              </div>

              <ul className="mt-7 flex-1 space-y-3">
                {PRICING.premium.items.map((item) => (
                  <li key={item} className="flex gap-3 text-small text-text-primary">
                    <CheckIcon className="h-5 w-5 text-brand-gold" />
                    {item}
                  </li>
                ))}
              </ul>
              <Button href="#download" size="lg" className="mt-8 w-full">
                {PRICING.premium.cta}
              </Button>
              <p className="mt-3 text-center text-caption text-text-muted">
                Purchased securely through the App Store or Google Play.
              </p>
            </div>
          </div>
        </div>

        {/* Detailed comparison */}
        <details className="group mx-auto mt-10 max-w-5xl" data-reveal>
          <summary className="mx-auto flex w-fit cursor-pointer list-none items-center gap-2 rounded-pill border border-border px-5 py-2.5 text-small font-medium text-text-primary transition-colors hover:bg-surface-elevated [&::-webkit-details-marker]:hidden">
            Compare plans in detail
            <svg viewBox="0 0 20 20" className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true">
              <path d="M5 8l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <div className="mt-6 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[520px] border-collapse text-small">
              <caption className="sr-only">Feature comparison between the Free and Premium plans</caption>
              <thead>
                <tr className="bg-surface-elevated text-left">
                  <th scope="col" className="px-5 py-4 font-medium text-text-secondary">Feature</th>
                  <th scope="col" className="w-[28%] px-5 py-4 text-center font-medium text-text-primary">Free</th>
                  <th scope="col" className="w-[28%] px-5 py-4 text-center font-medium text-brand-gold">Premium</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle bg-surface">
                {PRICING.comparison.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-5 py-3.5 text-left font-normal text-text-primary">{row.label}</th>
                    <td className="px-5 py-3.5 text-center text-text-secondary"><Cell value={row.free} /></td>
                    <td className="px-5 py-3.5 text-center text-text-primary"><Cell value={row.premium} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <p className="mx-auto mt-8 max-w-3xl text-center text-caption text-text-muted">{PRICING.footnote}</p>

        <QuestionPacks />
        <MatchPacks />
        <AllowanceNote />
      </div>
    </section>
  );
}
