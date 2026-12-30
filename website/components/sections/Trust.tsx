import { TRUST } from '@/lib/content';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { ShieldIcon, CardIcon, EyeIcon, TrashIcon, ArrowIcon } from '@/components/ui/Icons';

const ICONS = { privacy: ShieldIcon, payments: CardIcon, ai: EyeIcon, deletion: TrashIcon } as const;

export function Trust() {
  return (
    <section aria-labelledby="trust-heading" className="relative py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading id="trust-heading" eyebrow={TRUST.eyebrow} heading={TRUST.heading} />

        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.items.map((item, i) => {
            const Icon = ICONS[item.key as keyof typeof ICONS];
            return (
              <li key={item.key} className="card flex flex-col p-6" style={{ transitionDelay: `${i * 60}ms` }} data-reveal>
                <span className="flex h-11 w-11 items-center justify-center rounded-lg border border-brand-secondary/30 bg-brand-secondary/10 text-brand-secondary">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-[19px] leading-[26px]">{item.title}</h3>
                <p className="mt-2 flex-1 text-small text-text-secondary">{item.body}</p>
                {item.link ? (
                  <a
                    href={item.link.href}
                    className="mt-4 inline-flex w-fit items-center gap-1.5 text-small font-medium text-brand-accent hover:text-brand-highlight"
                  >
                    {item.link.label}
                    <ArrowIcon className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>

        <div className="mx-auto mt-8 flex max-w-4xl gap-4 rounded-xl border border-border-subtle bg-surface/50 p-5 sm:p-6" data-reveal>
          <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-status-warning" aria-hidden="true">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.6" />
            <path d="M12 7.5v5.5M12 16.2v.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          <p className="text-small text-text-secondary">
            <span className="font-medium text-text-primary">An interpretive practice. </span>
            {TRUST.disclaimer}
          </p>
        </div>
      </div>
    </section>
  );
}
