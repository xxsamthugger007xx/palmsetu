import { FAQ as FAQ_CONTENT, SITE } from '@/lib/content';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Accordion } from '@/components/ui/Accordion';

export function FAQ() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="relative border-t border-border-subtle py-20 sm:py-28">
      <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <SectionHeading id="faq-heading" eyebrow={FAQ_CONTENT.eyebrow} heading={FAQ_CONTENT.heading} align="left" />
          <p className="mt-6 max-w-sm text-small text-text-secondary" data-reveal>
            Read our{' '}
            <a href={SITE.privacyUrl} className="text-brand-accent underline-offset-4 hover:underline">
              Privacy Policy
            </a>{' '}
            and{' '}
            <a href={SITE.termsUrl} className="text-brand-accent underline-offset-4 hover:underline">
              Terms of Service
            </a>{' '}
            for the full details.
          </p>
        </div>
        <div data-reveal>
          <Accordion items={FAQ_CONTENT.items} />
        </div>
      </div>
    </section>
  );
}
