import { DOWNLOAD, HERO } from '@/lib/content';
import Image from 'next/image';
import { IMAGES } from '@/lib/images';
import { StoreBadges } from '@/components/ui/StoreBadges';
import { StarField } from '@/components/ui/StarField';
import { Constellation } from '@/components/ui/Constellation';
import { CheckIcon } from '@/components/ui/Icons';

export function Download() {
  return (
    <section id="download" aria-labelledby="download-heading" className="py-20 sm:py-28">
      <div className="container-page">
        <div
          className="relative isolate grid items-center gap-10 overflow-hidden rounded-xl border border-border bg-hero-panel px-6 py-12 sm:px-12 sm:py-16 lg:grid-cols-[1.3fr_0.7fr]"
          data-reveal
        >
          <StarField count={28} seed={21} className="-z-10" />
          <Constellation variant="corner" className="absolute -left-4 bottom-4 -z-10 w-48 opacity-50" />

          <div>
            <p className="eyebrow">{DOWNLOAD.eyebrow}</p>
            <h2 id="download-heading" className="mt-3 font-display text-[30px] leading-[38px] sm:text-[40px] sm:leading-[48px]">
              {DOWNLOAD.heading}
            </h2>
            <p className="mt-4 max-w-md text-body text-text-secondary">{DOWNLOAD.body}</p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
              {HERO.proof.map((p) => (
                <li key={p} className="flex items-center gap-2 text-small text-text-primary">
                  <CheckIcon className="h-4 w-4 text-brand-secondary" />
                  {p}
                </li>
              ))}
            </ul>
            <StoreBadges className="mt-8" />
          </div>

          <div className="relative mx-auto hidden w-full max-w-[260px] lg:block">
            <div className="absolute inset-0 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(106,90,240,0.45),transparent)] blur-2xl" />
            <Image src={IMAGES.icon} alt="Palm Setu app icon" width={256} height={256} className="mx-auto h-40 w-40 rounded-[36px] shadow-2xl" placeholder="blur" />
          </div>
        </div>
      </div>
    </section>
  );
}
