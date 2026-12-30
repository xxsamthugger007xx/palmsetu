'use client';

import { useEffect, useRef } from 'react';
import { FEATURES, SITE, type FeatureKey } from '@/lib/content';
import { CALCULATORS } from '@/lib/calculators';
import { ARTICLES } from '@/lib/blog';
import { HoroscopesIndex } from '@/components/horoscopes/HoroscopesIndex';
import { HoroscopeView } from '@/components/horoscopes/HoroscopeView';
import { LibraryIndex, LibraryEntry } from '@/components/library/Library';
import { ReportsIndex, WealthReport } from '@/components/reports/Reports';
import { BlogIndex, ArticleView, CalendarView } from '@/components/blog/Blog';
import { CalculatorsIndex } from '@/components/calc/CalculatorsIndex';
import { CalculatorView } from '@/components/calc/CalculatorView';
import { SampleReading } from '@/components/sections/SampleReading';
import { Pricing } from '@/components/sections/Pricing';
import { Download } from '@/components/sections/Download';
import { FAQ } from '@/components/sections/FAQ';
import { Trust } from '@/components/sections/Trust';
import { FeatureMotif } from '@/components/ui/FeatureMotif';
import { ArrowIcon, CheckIcon, SparkleIcon } from '@/components/ui/Icons';

// Views shown in the main area when a sidebar item is chosen. The app is a
// single page: each view is addressed by the URL hash (#pricing, #feature-palm
// ...), so links, sharing and the browser Back button all work.

export const PANEL_IDS = [
  'calculators', 'horoscopes', 'library', 'reports', 'report-wealth', 'blog',
  'sample', 'pricing', 'download', 'faq', 'feature-palm', 'feature-tarot', 'feature-astrology', 'feature-relationship',
] as const;
export type PanelId = string;

const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const HOROSCOPE_RE = new RegExp(`^horoscope-(${SIGNS.join('|')})-(daily|monthly|yearly)$`);
const CALENDAR_RE = /^calendar-(\d{4})(?:-(all|ekadashi|purnima|amavasya|sankranti))?$/;

export const isPanel = (h: string): boolean =>
  (PANEL_IDS as readonly string[]).includes(h) ||
  (h.startsWith('calc-') && CALCULATORS.some((c) => `calc-${c.id}` === h)) ||
  HOROSCOPE_RE.test(h) ||
  /^learn-[a-z0-9-]+$/.test(h) ||
  (h.startsWith('blog-') && ARTICLES.some((a) => `blog-${a.slug}` === h)) ||
  (CALENDAR_RE.test(h) && Number(h.slice(9, 13)) >= 1950 && Number(h.slice(9, 13)) <= 2100);

// Questions the AI Astrologer can genuinely answer for each lens.
const ASK: Partial<Record<FeatureKey, string[]>> = {
  palm: ['What do the major lines in palmistry represent?', 'What does a long heart line mean in palmistry?'],
  tarot: ['What does The Star card mean?', 'How does a Three-Card spread work?'],
  astrology: ['When will I achieve success in my career?', 'What is a Mahadasha and how does it work?'],
  relationship: ['When will I get married?', 'What is Guna Milan in Kundli matching?'],
};

const WHERE: Partial<Record<FeatureKey, string>> = {
  palm: 'Palm scans use your phone camera, so palm reports are created in the Palm Setu app.',
  tarot: 'Card draws and full spreads are in the Palm Setu app. You can ask about any card here.',
  astrology: 'Your chart already powers the answers here. The full Kundli view lives in the app.',
  relationship: 'Compatibility reports for two charts are created in the Palm Setu app.',
};

function FeaturePanel({ k, onAsk }: { k: FeatureKey; onAsk: (q: string) => void }) {
  const f = FEATURES.find((x) => x.key === k)!;
  return (
    <section aria-labelledby={`panel-${k}`} className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div
        className="relative overflow-hidden rounded-xl border border-border bg-surface p-7 sm:p-10"
        style={{ background: `radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, ${f.tint} 14%, transparent), transparent 60%), #111729` }}
      >
        <FeatureMotif k={f.key} tint={f.tint} className="pointer-events-none absolute -right-6 -top-4 w-56 opacity-90" />
        <p className="relative text-caption font-medium uppercase tracking-[0.16em]" style={{ color: f.tint }}>
          {f.title}
        </p>
        <h1 id={`panel-${k}`} className="relative mt-4 max-w-lg font-display text-[30px] leading-[38px] text-text-primary sm:text-display">
          {f.tagline}
        </h1>
        <p className="relative mt-4 max-w-xl text-body text-text-secondary">{f.body}</p>
        <ul className="relative mt-6 grid gap-2.5 sm:grid-cols-3">
          {f.points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-small text-text-primary">
              <CheckIcon className="mt-0.5 h-4 w-4" />
              {p}
            </li>
          ))}
        </ul>
      </div>

      {ASK[k] ? (
        <div className="mt-6 rounded-xl border border-border bg-surface/70 p-6">
          <p className="flex items-center gap-2 text-small font-medium text-text-primary">
            <SparkleIcon className="h-4 w-4 text-brand-accent" /> Ask the AI Astrologer
          </p>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {ASK[k]!.map((q) => (
              <li key={q}>
                <button
                  type="button"
                  onClick={() => onAsk(q)}
                  className="h-full w-full rounded-lg border border-border bg-bg/40 px-4 py-3 text-left font-display text-[16px] leading-[22px] text-text-primary transition-colors hover:border-brand-accentBorder hover:bg-surface-elevated"
                >
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-4 rounded-xl border border-border-subtle bg-surface/40 p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-small text-text-secondary">{WHERE[k]}</p>
        <a href="#download" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-pill bg-cta px-5 text-small font-medium text-white hover:brightness-110">
          {f.cta} <ArrowIcon className="h-4 w-4" />
        </a>
      </div>
    </section>
  );
}

export function Panel({ id, onAsk }: { id: PanelId; onAsk: (q: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);

  // These sections fade in on scroll on a long page; here they are shown at
  // once, so mark them visible immediately.
  useEffect(() => {
    ref.current?.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-visible'));
    ref.current?.parentElement?.scrollTo({ top: 0 });
  }, [id]);

  let body: React.ReactNode;
  const hm = id.match(HOROSCOPE_RE);
  const cm = id.match(CALENDAR_RE);
  if (id === 'horoscopes') body = <HoroscopesIndex />;
  else if (hm) body = <HoroscopeView key={id} sign={hm[1]} period={hm[2] as 'daily'} onAsk={onAsk} />;
  else if (id === 'library') body = <LibraryIndex />;
  else if (id.startsWith('learn-')) body = <LibraryEntry key={id} id={id.slice(6)} onAsk={onAsk} />;
  else if (id === 'reports') body = <ReportsIndex />;
  else if (id === 'report-wealth') body = <WealthReport onAsk={onAsk} />;
  else if (id === 'blog') body = <BlogIndex />;
  else if (id.startsWith('blog-')) body = <ArticleView key={id} slug={id.slice(5)} onAsk={onAsk} />;
  else if (cm) body = <CalendarView key={id} year={Number(cm[1])} kind={cm[2] && cm[2] !== 'all' ? cm[2] : null} />;
  else if (id === 'calculators') body = <CalculatorsIndex />;
  else if (id.startsWith('calc-')) body = <CalculatorView key={id} id={id.slice(5)} onAsk={onAsk} />;
  else if (id.startsWith('feature-')) body = <FeaturePanel k={id.slice(8) as FeatureKey} onAsk={onAsk} />;
  else if (id === 'sample') body = <SampleReading />;
  else if (id === 'pricing') body = <Pricing />;
  else if (id === 'faq')
    body = (
      <>
        <FAQ />
        <Trust />
      </>
    );
  else body = <Download />;

  return (
    <div ref={ref}>
      {body}
      <footer className="border-t border-border-subtle px-6 py-6 text-center text-caption text-text-muted">
        <a href={SITE.termsUrl} className="hover:text-text-secondary">Terms</a>
        {' · '}
        <a href={SITE.privacyUrl} className="hover:text-text-secondary">Privacy</a>
        {' · '}
        <a href={SITE.deleteAccountUrl} className="hover:text-text-secondary">Delete account</a>
        {' · '}
        <a href={SITE.supportUrl} className="hover:text-text-secondary">Support</a>
        {' · '}&copy; {new Date().getFullYear()} {SITE.name}
      </footer>
    </div>
  );
}
