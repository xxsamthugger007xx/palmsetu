import { SAMPLE } from '@/lib/content';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { LockIcon } from '@/components/ui/Icons';

// Example report previews. Every block is labelled "Example" on the page; the
// wording mirrors the app's own paywall sample.

function ExampleTag({ children, tint }: { children: React.ReactNode; tint: string }) {
  return (
    <span className="text-caption font-medium uppercase tracking-[0.14em]" style={{ color: tint }}>
      {children}
    </span>
  );
}

export function SampleReading() {
  const { palm, tarot, compatibility } = SAMPLE;
  const pct = Math.round((compatibility.score / compatibility.max) * 100);

  return (
    <section id="sample" aria-labelledby="sample-heading" className="relative py-20 sm:py-28">
      <div className="container-page">
        <SectionHeading id="sample-heading" eyebrow={SAMPLE.eyebrow} heading={SAMPLE.heading} body={SAMPLE.body} />

        <div className="mt-14 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
          {/* Palm report preview */}
          <article className="card relative overflow-hidden p-6 sm:p-8" data-reveal aria-label="Example palm report">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ExampleTag tint="#E7A98C">{palm.tag}</ExampleTag>
              <Badge>Free first report</Badge>
            </div>
            <h3 className="mt-4 font-display text-display">{palm.title}</h3>

            <div className="mt-6 space-y-5">
              {palm.sections.map((s) => (
                <div key={s.label} className="border-l-2 border-feature-palm/50 pl-4">
                  <p className="text-caption font-medium uppercase tracking-[0.12em] text-text-muted">{s.label}</p>
                  <p className="mt-1.5 text-body text-text-primary">{s.text}</p>
                </div>
              ))}
            </div>

            {/* Premium preview: what unlocks next */}
            <div className="mt-7 rounded-lg border border-brand-goldBorder bg-[rgba(242,190,92,0.06)] p-4 sm:p-5">
              <p className="flex items-center gap-2 text-small font-medium text-brand-gold">
                <LockIcon /> Go deeper with Premium
              </p>
              <ul className="mt-3 divide-y divide-border-subtle">
                {palm.locked.map((l) => (
                  <li key={l.label} className="flex items-center justify-between gap-4 py-2.5 text-small">
                    <span className="text-text-primary">{l.label}</span>
                    <span className="text-text-muted">{l.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="mt-4 text-caption text-text-muted">{palm.note}</p>
          </article>

          <div className="grid gap-5">
            {/* Tarot preview */}
            <article className="card p-6 sm:p-7" data-reveal aria-label="Example tarot spread">
              <ExampleTag tint="#A78BFA">{tarot.tag}</ExampleTag>
              <ol className="mt-5 grid grid-cols-3 gap-3">
                {tarot.cards.map((c) => (
                  <li key={c.position} className="text-center">
                    <div className="mx-auto flex aspect-[2/3] w-full max-w-[96px] items-center justify-center rounded-md border border-feature-tarot/40 bg-[linear-gradient(160deg,rgba(167,139,250,0.18),rgba(17,23,41,0.9))]">
                      <svg viewBox="0 0 24 24" className="h-6 w-6 text-feature-tarot" aria-hidden="true">
                        <path d="M12 5l1.6 3.9L17.5 10.5l-3.9 1.6L12 16l-1.6-3.9L6.5 10.5l3.9-1.6z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <p className="mt-2 text-caption text-text-muted">{c.position}</p>
                    <p className="text-caption font-medium text-text-primary">{c.name}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-small text-text-secondary">{tarot.text}</p>
            </article>

            {/* Compatibility preview */}
            <article className="card p-6 sm:p-7" data-reveal aria-label="Example Kundli matching">
              <ExampleTag tint="#F08DB5">{compatibility.tag}</ExampleTag>
              <div className="mt-5 flex items-center gap-5">
                <div
                  className="relative grid h-20 w-20 shrink-0 place-items-center rounded-full"
                  style={{ background: `conic-gradient(#F08DB5 ${pct}%, rgba(160,178,230,0.12) 0)` }}
                  role="img"
                  aria-label={`Example score ${compatibility.score} of ${compatibility.max}`}
                >
                  <div className="grid h-[66px] w-[66px] place-items-center rounded-full bg-surface">
                    <span className="font-display text-title text-text-primary">{compatibility.score}</span>
                  </div>
                </div>
                <dl className="flex-1 divide-y divide-border-subtle">
                  {compatibility.rows.map((r) => (
                    <div key={r.label} className="flex justify-between gap-3 py-1.5 text-small">
                      <dt className="text-text-secondary">{r.label}</dt>
                      <dd className="text-text-primary">{r.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <p className="mt-4 flex items-center gap-2 text-caption text-text-muted">
                <LockIcon className="h-3.5 w-3.5" /> Compatibility reports are part of Premium.
              </p>
            </article>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center gap-3 text-center" data-reveal>
          <Button href="#download" size="lg">
            Get my own reading
          </Button>
          <p className="text-caption text-text-muted">Your first palm report is free.</p>
        </div>
      </div>
    </section>
  );
}
